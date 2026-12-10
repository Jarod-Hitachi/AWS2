// Copyright (c) 2021 Siemens

/**
 * @module js/FgfSubsetRecipeChipsUtils
 */

import _ from 'lodash';
import eventBus from 'js/eventBus';
import localeService from 'js/localeService';
import subsetPanelUtils from 'js/subsetPanelUtils';

var applicableCategoryTypes = [ 'Attribute', 'Partition' ];

/**
  * Build master list of chips to display in filter panel
  * @param {*} recipe array of recipe terms
  * @param {*} nSelectedText n selected text
  * @returns {Object} array of chips to display
  */
export let buildRecipeChips = function( recipe ) {
    const localTextBundle = localeService.getLoadedText( 'OccurrenceManagementSubsetConstants' );
    let _nSelectedText = localTextBundle.nSelectedLabel;

    let chips = [];
    if( recipe ) {
        for( var index = 0; index < recipe.length; index++ ) {
            var parentChip = getRecipeParentChip( recipe[index], _nSelectedText, index );
            chips.push( parentChip );
        }
    }
    return chips;
};

/**
  * Update Recipe State with isClearAll flag
  * @param {*} recipeState atomic data with recipe
  */
export let clearRecipe = function( recipeState ) {
    const newRecipeState = { ...recipeState.value };
    newRecipeState.isClearAll = true;
    recipeState.update( newRecipeState );
};


/**
  * Creates the chip that will be added to the master chip list
  * @function createChip
  * @param {Object} parent If chip is a parent chip
  * @param {Object} numberOfChips if parent chip how many children chips exist
  * @param {Object} categoryName name of category
  * @param {Object} filterDisplayName display name of filter
  * @param {Object} internalCategoryName internal category name
  * @param {Object} internalFilterName internal filter name
  * @param {Object} filterType type of filter
  * @param {Object} childrenChips if parent this is children chips to display in group
  * @param {Object} recipeTerm recipe term criteria operator
  * @param {Object} recipeTermIndex recipe term index
  * @returns {Object} recipeChip
  */
function createChip( parent, numberOfChips, categoryName, filterDisplayName, internalCategoryName, internalFilterName, filterType, childrenChips, recipeTerm, recipeTermIndex ) {
    let displayLabel;
    let isFirstRecipe = recipeTermIndex === 0;
    const localTextBundle = localeService.getLoadedText( 'OccurrenceManagementSubsetConstants' );
    // Add recipe logic
    if ( numberOfChips > 1 && parent ) {
        displayLabel = categoryName + ': ' + numberOfChips + ' ' + localTextBundle.nSelectedLabel;
        internalFilterName = 'parentChip';
    } else {
        if( categoryName !== '' ) {
            displayLabel = categoryName + ': ' + filterDisplayName;
        }else if ( recipeTerm.criteriaType === 'Proximity' ) {
            displayLabel = localTextBundle.proximityTitle + ': ' + filterDisplayName;
        } else{
            displayLabel = filterDisplayName;
        }
    }

    /*
     if( isFirstRecipe && parent ) {
         displayLabel = localTextBundle.subsetRecipeOperatorFor + '  ' + displayLabel;
     } else if( !isFirstRecipe && parent ) {
         if ( recipeTerm.criteriaOperatorType === 'Exclude'  ) {
             displayLabel = localTextBundle.subsetRecipeOperatorNot + '  ' + displayLabel;
         } else if( recipeTerm.criteriaOperatorType === 'Include' ) {
             displayLabel = localTextBundle.subsetRecipeOperatorOr + '  ' + displayLabel;
         } else if ( recipeTerm.criteriaOperatorType === 'Filter' ) {
             displayLabel = localTextBundle.subsetRecipeOperatorAnd + '  ' + displayLabel;
         }
     }
     */


    var removeRecipeIcon = 'miscRemoveBreadcrumb';
    if( isFirstRecipe && parent ) {
        removeRecipeIcon = '';
    }

    let recipeChip = {
        uiIconId: removeRecipeIcon,
        chipType: 'BUTTON',
        selected: false,
        labelDisplayName: displayLabel,
        labelInternalCategoryName: internalCategoryName,
        labelInternalFilterName: internalFilterName,
        chipFilterType: filterType,
        recipeTerm: recipeTerm,
        recipeTermIndex: recipeTermIndex
    };

    if ( childrenChips && childrenChips.length > 1 ) {
        recipeChip.children = childrenChips;
    }

    return recipeChip;
}

/**
  * Remove selected chip from current list of displayed or overflow chips
  * @param {*} recipeObject recipeObject
  * @param {*} chipToRemove selected chip to remove
  */
export let removeSelectedChip = function( recipeObject, chipToRemove ) {
    var subCriteriaIndex; var selectedValue;
    if ( chipToRemove.subCriteriaIndex !== undefined ) {
        subCriteriaIndex = chipToRemove.subCriteriaIndex;
        selectedValue = chipToRemove.labelDisplayName;
    }
    // selectedValue = chipToRemove.labelDisplayName;
    var existingRecipe = _.cloneDeep( recipeObject.recipe );
    var updatedRecipe = subsetPanelUtils.update4GRecipeCriteriaList( existingRecipe, chipToRemove.recipeTerm, chipToRemove.recipeTermIndex, selectedValue, subCriteriaIndex );
    eventBus.publish( 'occmgmt.recipeUpdated', {
        updatedRecipe
    } );
};

/**
  * This method will extract the value for the input recipe criteria. For e.g., a
  * partition name is a value for a physical partition type.
  *
  * @param {String} recipeDisplayName : Recipe Criteria Display Name
  * @return {String} : The recipe value for the input recipe criteria.
  */
let getRecipeValue = function( recipeDisplayName ) {
    var value = recipeDisplayName.split( '_$CAT_' );
    return value[ 1 ];
};

/**
  * This function will extract all selected terms in the input recipe criteria and return
  * them as an array.
  *
  * @param {String} recipeDisplayName : Recipe Criteria Display Name
  * @return {String[]} : An array of all selected terms in the input recipe criteria.
  */
let selectedTerms = function( recipeDisplayName ) {
    var recipeValuesString = getRecipeValue( recipeDisplayName );
    var allSelectedTerms = {};
    if( recipeValuesString ) {
        allSelectedTerms = recipeValuesString.split( '^' );
    }
    return allSelectedTerms;
};

/**
  * This function will return the proximity recipe label as Within <distance><UOM> of <n> Selected
  * eg
  * input stream :Within 0.001 m of INTERIOR CK_SmartDiscovery/A;1-INTERIOR CK^POWERTRAIN DC_SmartDiscovery/A;1-POWERTRAIN DC
  * output       :Within 0.001 m of 2 Selected
  * @param {String}  nSelectedText : N selected text
  * @param {String}  recipeDisplayName : Recipe Criteria Display Name
  * @return {String}  proximity n selected label
  */
let getProximityNSelectedLabel = function( nSelectedText, recipeDisplayName ) {
    var temp = recipeDisplayName;
    var selections = [];
    selections = temp.split( '^' );
    var pos = recipeDisplayName.indexOf( ' ' );
    for( var i = 1; i < 4; i++ ) {
        pos = recipeDisplayName.indexOf( ' ', pos + 1 );
    }
    var initialText = recipeDisplayName.slice( 0, pos + 1 );
    return initialText + selections.length + ' ' + nSelectedText;
};

/**
  * This method will extract the Label for the input recipe criteria. For e.g., a
  * partition Scheme Name is a Label for a selected physical partition type.
  * For Proximity if isProximityTitle is true:
  *   input stream :Within 0.001 m of INTERIOR CK_SmartDiscovery/A;1-INTERIOR CK^POWERTRAIN DC_SmartDiscovery/A;1-POWERTRAIN DC
  *   output       :Within 0.001 m of INTERIOR CK_SmartDiscovery/A;1-INTERIOR CK
  *                 POWERTRAIN DC_SmartDiscovery/A;1-POWERTRAIN DC
  *
  * For Proximity if isProximityTitle is false:
  *      input stream :Within 0.001 m of INTERIOR CK_SmartDiscovery/A;1-INTERIOR CK^POWERTRAIN DC_SmartDiscovery/A;1-POWERTRAIN DC
  *      output       :Within 0.001 m of 2 Selected
  *
  * @param {String} recipeItem : Recipe term to display
  * @param {String} recipeDisplayName : Recipe Criteria Display Name
  * @param {Boolean} isProximityTitle Optional :Is used to implement the title/extended tooltip for proximity
  * @param {String} nSelectedText : n selected text
  * @return {String} : The recipe Label for the input recipe criteria.
  */
let getRecipeLabel = function( recipeItem, recipeDisplayName, isProximityTitle, nSelectedText ) {
    if ( recipeItem.criteriaType === 'Proximity' ) {
        if ( recipeDisplayName.indexOf( '^' ) > 0 ) {
            if( isProximityTitle ) {
                return recipeDisplayName.replace( /\^/g, ',\n' );
            }

            recipeDisplayName = getProximityNSelectedLabel( nSelectedText, recipeDisplayName );
        }
        return recipeDisplayName;
    }
    if ( recipeItem.criteriaType === 'SelectedElement' ) {
        var elementDisplayString = recipeDisplayName.split( '_$CAT_' )[0];
        if ( elementDisplayString.length === 0 ) {
            var resource = localeService.getLoadedText( 'OccurrenceManagementSubsetConstants' );
            return resource.selectedElementDisplayString;
        }
    }


    return recipeDisplayName.split( '_$CAT_' )[0];
};

/**
  * Returns a parent chip to build chips for addition to the display chips array
  * @function getFilterParentChip
  * @param {Object} recipeTerm recipe term
  * @param {String} nSelectedText n selected text
  * @param {Boolean} recipeTermIndex recipe term index
  * @returns {Object} parentChip
  */
function getRecipeParentChip( recipeTerm, nSelectedText, recipeTermIndex ) {
    var childrenChips = [];
    var parent;

    //Create initial chip. If multiple of same category exist create child chip
    var numberOfChips = recipeTerm.criteriaDisplayValue.split( '_$PROP_' ).length;
    var nSelectedTerms = selectedTerms( recipeTerm.criteriaDisplayValue );
    var internalCategoryName = recipeTerm.criteriaValues[0];
    var internalFilterName = recipeTerm.criteriaValues[1];
    var filterType = recipeTerm.criteriaType;
    var recipeTermDisplayName = '';
    var categoryName = '';

    if( recipeTerm.criteriaType === 'Group' ) {
        recipeTermDisplayName = getRecipeLabel( recipeTerm, recipeTerm.criteriaDisplayValue );
    } else if( recipeTerm.criteriaType === 'Proximity' ) {
        recipeTermDisplayName = getRecipeLabel( recipeTerm, recipeTerm.criteriaDisplayValue, false, nSelectedText );
    } else if( nSelectedTerms.length > 1 ) {
        categoryName = getRecipeLabel( recipeTerm, recipeTerm.criteriaDisplayValue );
        recipeTermDisplayName = nSelectedTerms.length +  ' '  + nSelectedText;
        for( var subCriteriaIndex = 0; subCriteriaIndex < nSelectedTerms.length; ++subCriteriaIndex ) {
            parent = false;
            let chipChild = createChip( parent, numberOfChips, '', nSelectedTerms[subCriteriaIndex], internalCategoryName, recipeTerm.criteriaValues[subCriteriaIndex + 1], filterType, null, recipeTerm, recipeTermIndex );
            chipChild.subCriteriaIndex = subCriteriaIndex;
            childrenChips.push( chipChild );
        }
    }
    parent = true;
    if( recipeTerm.criteriaType !== 'Group' && recipeTerm.criteriaType !== 'Proximity' && nSelectedTerms.length === 1 && numberOfChips <= 1 ) {
        recipeTermDisplayName = getRecipeValue( recipeTerm.criteriaDisplayValue );
        categoryName = getRecipeLabel( recipeTerm, recipeTerm.criteriaDisplayValue );
    } else if( numberOfChips > 1 ) {
        // recipeTermDisplayName = getRecipeValue( recipeTerm.criteriaDisplayValue );
        categoryName = recipeTermDisplayName;
    }
    if( recipeTermDisplayName === '' ) {
        recipeTermDisplayName = getRecipeLabel( recipeTerm, recipeTerm.criteriaDisplayValue );
    }
    return createChip( parent, numberOfChips, categoryName, recipeTermDisplayName, internalCategoryName, internalFilterName, filterType, childrenChips, recipeTerm, recipeTermIndex );
}
export let doNothing = function() {

};

export default {
    buildRecipeChips,
    removeSelectedChip,
    clearRecipe,
    doNothing
};

