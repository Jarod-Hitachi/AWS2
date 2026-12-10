// Copyright (c) 2022 Siemens

/**
 * @module js/subsetPanelUtils
 */

import _ from 'lodash';
import appCtxService from 'js/appCtxService';
import cdm from 'soa/kernel/clientDataModel';
import commandMapSvc from 'js/commandsMapService';
import eventBus from 'js/eventBus';
import occmgmtUtils from 'js/occmgmtUtils';


var exports = {};

/**
     * Get the valid objects for proximity filter
     *
     * @returns {Object} Valid proximity target objects
     */
export let getValidProximityTarget = function() {
    var selections = appCtxService.getCtx( 'mselected' );
    var selectionObjs = [];

    // fetch product of last selected element and it should be equal to product of rest selections
    var pciOfLastSelectedElement = cdm.getObject( occmgmtUtils
        .getProductContextForProvidedObject( selections[ selections.length - 1 ] ) );
    if( pciOfLastSelectedElement ) {
        var productOfLastSelectedElement = pciOfLastSelectedElement.props.awb0Product.dbValues[ 0 ];

        if( selections !== null && selections.length > 0 ) {
            for( var i = 0; i < selections.length; i++ ) {
                var underlyingObj = null;
                if( commandMapSvc.isInstanceOf( 'Awb0Element', selections[ i ].modelType ) &&
                        productOfLastSelectedElement === cdm.getObject( occmgmtUtils
                            .getProductContextForProvidedObject( selections[ i ] ) ).props.awb0Product.dbValues[ 0 ] ) {
                    underlyingObj = cdm.getObject( selections[ i ].props.awb0UnderlyingObject.dbValues[ 0 ] );
                }
                if( underlyingObj !== null ) {
                    // Add only non-promissary Design Elements to Targets list
                    if( commandMapSvc.isInstanceOf( 'Cpd0DesignElement', underlyingObj.modelType ) ) {
                        var categoryProperty = underlyingObj.props.cpd0category.dbValues[ 0 ];
                        if( categoryProperty !== 'promissory' ) {
                            selectionObjs.push( selections[ i ] );
                        }
                    } else if( commandMapSvc.isInstanceOf( 'Bom0AbstractPartUsage', underlyingObj.modelType ) ) { //TODO: This type check needs to be removed. AW-50387 is tracking this work.
                        selectionObjs.push( selections[ i ] );
                    }
                }
            }
        }
    }
    return selectionObjs;
};

export let updateSharedDataWithRecipeBeforeNavigate = function( activeViewSharedData, sharedData, recipeTerm, proximityRecipeIndexToUpdate, nextActiveView, recipeOperator )  {
    let newActiveViewSharedData = activeViewSharedData && activeViewSharedData.value ? { ...activeViewSharedData.getValue() } : {};
    let newSharedData = sharedData && sharedData.value ? { ...sharedData.getValue() } : {};

    if( recipeTerm ) {
        newSharedData.recipeTermToAdd = recipeTerm;
        if( proximityRecipeIndexToUpdate >= 0 ) {
            newSharedData.proximityRecipeIndexToUpdate =  proximityRecipeIndexToUpdate;
        }
    } else{
        newSharedData.recipeTermToAdd = undefined;
        newSharedData.proximityRecipeIndexToUpdate = undefined;
    }
    if( recipeOperator ) {
        newSharedData.recipeOperator = recipeOperator;
    }
    sharedData.update && sharedData.update( newSharedData );

    if( nextActiveView ) {
        newActiveViewSharedData.activeView = nextActiveView;
    }
    return { newViewSharedData: newActiveViewSharedData, sharedData: newSharedData };
};

export let update4GRecipeCriteriaList = function( existingRecipe, recipeItem, pathToItem, selectedValue, subCriteriaIndex ) {
    var recipe =  existingRecipe;
    var deletedRecipe = _.cloneDeep( recipeItem );
    var recipeTermToModify2;
    var inGroup = false;
    //LCS-454632 Get the filter separator value from the preference AW_FacetValue_Separator
    var preferences = appCtxService.getCtx( 'preferences' );
    var filterSeparator = preferences.AW_FacetValue_Separator ? preferences.AW_FacetValue_Separator[ 0 ] : '^';

    if( typeof pathToItem !== 'string' ) {
        pathToItem = JSON.stringify( pathToItem );
    }

    var indexes = pathToItem.split( '.' );
    if( indexes.length > 1 ) {
        inGroup = true;
    }
    var recipeIndex = indexes.pop();
    var copyOfIndexes;
    var parentGroup;
    if( inGroup ) {
        // find the parent group
        // make a copy since we do not want the original input to be changed
        copyOfIndexes = indexes.slice();
        parentGroup = findParentGroup( recipe, recipeItem, copyOfIndexes );
        if( parentGroup ) {
            recipeTermToModify2 = parentGroup.subCriteria[ recipeIndex ];
        }
    } else {
        recipeTermToModify2 = recipe[ recipeIndex ];
    }
    if( recipeTermToModify2 ) {
        if( selectedValue ) {
            // modify criteriaValues array
            // A value in the Recipe Term is deleted
            var selectedCriteriaValues = recipeTermToModify2.criteriaDisplayValue.split( '_$CAT_' )[ 1 ];
            var recipeIndexToBeRemoved;
            // If selectedValue is within the multi valued recipe term delete at the specified index
            if ( subCriteriaIndex !== undefined ) {
                var displayNameCategory = recipeTermToModify2.criteriaDisplayValue.split( '_$CAT_' )[ 0 ];
                recipeIndexToBeRemoved = subCriteriaIndex;
                if ( recipeTermToModify2.criteriaType === 'SelectedElement' ) {
                    recipeTermToModify2.criteriaValues.splice( recipeIndexToBeRemoved, 1 );
                }  else if( recipeTermToModify2.criteriaType === 'Attribute' ) {
                    recipeTermToModify2.criteriaValues.splice( recipeIndexToBeRemoved + 1, 1 );
                } else {
                    recipeTermToModify2.criteriaValues.splice( recipeIndexToBeRemoved, 1 );
                }
                // modify criteriaDisplayValue
                var criteriaDisplayValues = selectedCriteriaValues.split( filterSeparator );
                criteriaDisplayValues.splice( recipeIndexToBeRemoved,  1 );
                var displayValue = '';
                for( var i = 0; i < criteriaDisplayValues.length; i++ ) {
                    displayValue = displayValue.concat( criteriaDisplayValues[ i ] );
                    if ( i !== criteriaDisplayValues.length - 1 ) {
                        displayValue = displayValue.concat( filterSeparator );
                    }
                }
                recipeTermToModify2.criteriaDisplayValue = displayNameCategory + '_$CAT_' + displayValue;
            } else {
                recipeIndexToBeRemoved = selectedCriteriaValues ? selectedCriteriaValues.split( '^' ).indexOf( selectedValue ) : -1;
                if( recipeIndexToBeRemoved !== -1 ) {
                    recipeTermToModify2.criteriaValues.splice( recipeIndexToBeRemoved + 1, 1 );

                    // modify criteriaDisplayValue
                    if( recipeTermToModify2.criteriaDisplayValue.includes( filterSeparator + selectedValue ) ) {
                        recipeTermToModify2.criteriaDisplayValue = recipeTermToModify2.criteriaDisplayValue.replace( filterSeparator +
                             selectedValue, '' );
                    } else if( recipeTermToModify2.criteriaDisplayValue.includes( selectedValue + filterSeparator ) ) {
                        recipeTermToModify2.criteriaDisplayValue = recipeTermToModify2.criteriaDisplayValue.replace(
                            selectedValue + filterSeparator, '' );
                    }
                }
            }
        } else {
            if( inGroup ) {
                var onlyTerm = true;
                copyOfIndexes = indexes.slice();
                onlyTerm = findIfOnlyTermInGroupHierarchy( recipe, copyOfIndexes, onlyTerm );
                if( onlyTerm ) {
                    copyOfIndexes = indexes.slice();
                    clearGroupHierarchy( recipe, copyOfIndexes );
                    recipeTermToModify2.criteriaOperatorType = 'Clear';
                } else {
                    parentGroup.subCriteria.splice( recipeIndex, 1 );
                }
            } else {
                // The Recipe Term is deleted
                if( recipe.length === 1 ) {
                    recipe[ 0 ].criteriaOperatorType = 'Clear';
                } else {
                    recipe.splice( recipeIndex, 1 );
                }
            }
        }
    }
    return {
        updatedRecipes: recipe,
        deletedRecipe: deletedRecipe
    };
};

/**
  * Return the Parent recipe term if it is in a group
  * @param {Object} recipe - recipe object
  * @param {Object} recipeItem -  recipe item to find
  * @param {Object} indexes - list of indexes
  * @return {Object} parent group recipe
  */
var findParentGroup = function( recipe, recipeItem, indexes ) {
    var parentGroup;
    if( indexes ) {
        parentGroup = recipe[ indexes[ 0 ] ];
        indexes.shift();
        if( indexes.length !== 0 ) {
            parentGroup = findParentGroup( parentGroup.subCriteria, recipeItem, indexes );
        }
    }
    return parentGroup;
};

/**
  * Find if in the group hierarchy that the recipe is being deleted, it is the only term
  * @param {Object} recipe recipe object
  * @param {Object} indexes list of indexes
  * @param {boolean} onlyTerm true if only term in group
  * @return {boolean} returns true if only term in group
  */
var findIfOnlyTermInGroupHierarchy = function( recipe, indexes, onlyTerm ) {
    if( indexes ) {
        var parentGroup = recipe[ indexes[ 0 ] ];
        indexes.shift();
        if( parentGroup.subCriteria.length !== 1 ) {
            onlyTerm = false;
        }
        if( indexes.length !== 0 && onlyTerm ) {
            onlyTerm = findIfOnlyTermInGroupHierarchy( parentGroup.subCriteria, indexes, onlyTerm );
        }
    }
    return onlyTerm;
};

/**
  * Clear the operator on each of the recipe term in the hierarchy if the recipe item is the only term in group
  * hierarchy.
  * @param {Object} recipe - recipe object
  * @param {Object} indexes - list of indexes
  */
var clearGroupHierarchy = function( recipe, indexes ) {
    if( indexes ) {
        var parentGroup = recipe[ indexes[ 0 ] ];
        parentGroup.criteriaOperatorType = 'Clear';
        indexes.shift();
        if( indexes.length !== 0 ) {
            parentGroup = clearGroupHierarchy( parentGroup.subCriteria, indexes );
        }
    }
};

export default exports = {
    getValidProximityTarget,
    updateSharedDataWithRecipeBeforeNavigate,
    update4GRecipeCriteriaList
};
