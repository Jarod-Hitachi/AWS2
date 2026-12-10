// Copyright (c) 2022 Siemens

/**
 * @module js/fgfProximityFilterService
 */
import _ from 'lodash';
import AwPromiseService from 'js/awPromiseService';
import cdm from 'soa/kernel/clientDataModel';
import clientDataModel from 'soa/kernel/clientDataModel';
import commandMapSvc from 'js/commandsMapService';
import eventBus from 'js/eventBus';
import localeSvc from 'js/localeService';
import messagingSvc from 'js/messagingService';
import occmgmtUtils from 'js/occmgmtUtils';
import prefService from 'soa/preferenceService';
import subsetPanelUtils from 'js/subsetPanelUtils';


var exports = {};

var distanceUnitLabel = null;
var unitOfMeasurement = null;

/**
* Build a single string filter that is displayed as a link.
*
* @param {object} filterValueObject The object that contains details about the filter values available.
* @returns {Object} The string filter
*/
export let getFilterValue = function( filterValueObject ) {
    var filterValue = {};
    filterValue.name = filterValueObject.stringDisplayValue;
    filterValue.count = filterValueObject.count;
    filterValue.endDateValue = filterValueObject.endDateValue;
    filterValue.endNumericValue = filterValueObject.endNumericValue;
    // filterValue.selected = filterValueObject.selected;
    filterValue.selected = {
        displayName: filterValueObject.count > 0 ? `${filterValueObject.stringDisplayValue} (${filterValueObject.count})` : `${filterValueObject.stringDisplayValue}`,
        uiValue: filterValueObject.count > 0 ? `${filterValueObject.stringDisplayValue} (${filterValueObject.count})` : `${filterValueObject.stringDisplayValue}`,
        dbValue: filterValueObject.selected
    };
    filterValue.startDateValue = filterValueObject.startDateValue;
    filterValue.startStartEndRange = filterValueObject.startEndRange;
    filterValue.startNumericValue = filterValueObject.startNumericValue;
    filterValue.stringValue = filterValueObject.stringValue;
    filterValue.type = 'StringFilter';
    filterValue.showCount = false;
    if( filterValue.name === '' && filterValue.stringValue === '$NONE' ) {
        filterValue.name = 'Unassigned';
    }
    if( filterValueObject.hasChildren ) {
        filterValue.suffixIconId = 'cmdChild';
        filterValue.showSuffixIcon = true;
    }
    return filterValue;
};

/**
 * Get the valid objects for proximity filter
 *
 * @param {Boolean} isPanelInitializedWithProximityRecipe indicator if panel is already initialized with recipe
 * @param {Object} inputValidTargets view input valid targets
 * @param {Object} inputRecipeValidTargets view input targets from recipe being edited
 * @param {Object} sharedData shared data between parent and proximity view
 * @returns {Object} Valid proximity target objects
 */
export let getValidProximityTarget = function( isPanelInitializedWithProximityRecipe, inputValidTargets, inputRecipeValidTargets, sharedData ) {
    let validTargets = [];
    let areTargetsChanged;
    let elementNotFound;
    let nSelectedText;
    const localTextBundle = localeSvc.getLoadedText( 'OccurrenceManagementSubsetConstants' );
    // Set targets from recipe term when initializing the panel
    if( !isPanelInitializedWithProximityRecipe && sharedData.recipeTermToAdd && sharedData.proximityRecipeIndexToUpdate >= 0 ) {
        let criteriaValues = sharedData.recipeTermToAdd.criteriaValues;
        let proximityObjUids = [];
        for( var i = 1; i < criteriaValues.length - 2; i++ ) {
            proximityObjUids.push( criteriaValues[i] );
        }

        validTargets = getModelObjectsFromUids( proximityObjUids );
        areTargetsChanged =  areTargetsChangedFromInputRecipe( inputValidTargets, validTargets );
        elementNotFound = getElementNotFoundIndicator( validTargets, proximityObjUids )  && !_.isUndefined( sharedData.recipeTermToAdd );
        if( validTargets.length > 5 ) {
            nSelectedText = validTargets.length + ' ' + localTextBundle.nSelectedLabel;
        }
        return { validTargets : validTargets, isPanelInitializedWithProximityRecipe: true,  isInputChanged: areTargetsChanged,
            recipeValidTargets: validTargets, elementNotFound: elementNotFound, displayNSelectedText: nSelectedText };
    }

    // Set targets from PWA selections
    validTargets = subsetPanelUtils.getValidProximityTarget( );
    if( validTargets.length > 5 ) {
        nSelectedText = validTargets.length + ' ' + localTextBundle.nSelectedLabel;
    }

    areTargetsChanged =  areTargetsChangedFromInputRecipe( inputRecipeValidTargets, validTargets );
    // Set false as we are dealing with selections from PWA
    elementNotFound = false;
    return  { validTargets : validTargets, isInputChanged: areTargetsChanged,
        recipeValidTargets: inputRecipeValidTargets, elementNotFound: elementNotFound, displayNSelectedText: nSelectedText };
};

let getElementNotFoundIndicator = function( validTargets, proximityUids ) {
    if( _.isEmpty( validTargets ) ) {
        return true;
    }
    if( proximityUids && validTargets.length !== proximityUids.length ) {
        // Case: when some targets are filtered out and some filtered in
        return true;
    }
    return false;
};

let getModelObjectsFromUids = function( objectUids ) {
    let validTargets = [];
    _.forEach( objectUids, function( uid ) {
        var obj = cdm.getObject( uid );

        if( obj ) {
            validTargets.push( obj );
        }
    } );
    return validTargets;
};

/**
* Function to compare recipe term target objects and pwa selections
*
* @param {currentTargets} currentTargets recipe target objects
* @param {newTargets} newTargets pwa selections
* @returns {Boolean} true if recipe targets are same as pwa selections, false otherwise
*
*/
let areTargetsChangedFromInputRecipe = function( currentTargets, newTargets ) {
    let areTargetsChanged = false;
    if( !currentTargets && newTargets || currentTargets && !newTargets  )    {
        return areTargetsChanged;
    }
    if( currentTargets && newTargets ) {
        if( currentTargets.length !== newTargets.length ) {
            return true;
        }
        _.forEach( currentTargets, function( currentTarget ) {
            var matchedTarget = _.find( newTargets, function( newTarget ) {
                if( newTarget.uid === currentTarget.uid ) {
                    return newTarget;
                }
            } );
            if( !matchedTarget ) {
                areTargetsChanged = true;
            }
        } );
    }
    return areTargetsChanged;
};

/**
* Function to read the Distance unit of measure preference and the get the localized value for it
*
* @return {Promise} A promise that get resolved to return distance label
*/
export let getDistanceUnit = function() {
    var deferred = AwPromiseService.instance.defer();
    prefService.getStringValue( 'RDV_user_defined_units_of_measure' ).then( function( preferenceValue ) {
        var distanceLabel = null;
        if( preferenceValue ) {
            var distanceUnit = _.lowerCase( preferenceValue );

            //If Preference value is set to "UNKNOWN" then set the default UOM as "Meters". This is in synch with AW server code
            if( distanceUnit === 'unknown' ) {
                distanceUnit = 'meters';
            }
            unitOfMeasurement =  _.upperFirst( distanceUnit );
            var resource = 'OccurrenceManagementSubsetConstants';
            distanceLabel = localeSvc.getLocalizedText( resource, distanceUnit );
        }
        deferred.resolve( distanceLabel );
    } );
    return deferred.promise;
};

/**
* Function to apply proximity filter
*          -update the modified recipe on the appContext
*          -trigger acePwa.reset event to reload content
*
* @param {Number} distanceValue distance value
* @param {Object[]} validTargets valid targets for proximity
* @param {Object} sharedData shared data with discovery panel
* @param {Object} activeViewSharedData shared data to update active view
*/
export let applyProximityFilterInRecipe = function( distanceValue, validTargets, sharedData, activeViewSharedData, occContext, recipeState, searchState, appliedFilters ) {
    var criteriaVal = [ 'SelectedElement' ];

    if( _.isEmpty( validTargets ) && sharedData.recipeTermToAdd ) {
        // This would be the distance edit case
        // Copy over targets from input  proximity recipe term
        for( var idx = 1; idx < sharedData.recipeTermToAdd.criteriaValues.length - 1; idx++ ) {
            criteriaVal.push(  sharedData.recipeTermToAdd.criteriaValues[ idx ] );
        }
    } else {
        for( var i = 0; i < validTargets.length; i++ ) {
            var targetObj = null;
            //TODO: This type check needs to be removed. AW-50387 is tracking this work.
            if( commandMapSvc.isInstanceOf( 'Awb0Element', validTargets[ i ].modelType ) &&
                  !commandMapSvc.isInstanceOf( 'Fgb0PartUsage', validTargets[ i ].modelType ) ) {
                targetObj = clientDataModel.getObject( validTargets[ i ].props.awb0UnderlyingObject.dbValues[ 0 ] );
            } else {
                targetObj = validTargets[ i ];
            }
            criteriaVal.push( targetObj.uid );
        }

        criteriaVal.push( 'True' );
    }

    //CriteriaValues is String array
    //It is observed that sometimes viewModelProperty of type Double hold the string value, as a result there was no need to convert it to string.
    //But sometimes it has double value causing JSON parsing error. So convert the proximity double value to String before sending to server.
    criteriaVal.push( distanceValue.toString() );

    // - Set recipe operator based on category logic
    var recipeOperator = 'Filter';
    if( sharedData && sharedData.recipeOperator ) {
        recipeOperator = sharedData.recipeOperator;
    }
    var proximityCriteria = {
        criteriaDisplayValue: '',
        criteriaOperatorType: recipeOperator,
        criteriaType: 'Proximity',
        criteriaValues: criteriaVal,
        subCriteria: []
    };

    //While applying proximity filters, we are ensuring to read existing recipe and
    //add newly applied proximity term to it. This is because proximity filters are sent as a part of recipe to SOA input.
    var proximityValue = [ proximityCriteria ];
    var recipe = _.clone( recipeState.recipe );

    //Checking if this is recipe edit.
    var proximityRecipeIndexToUpdate;
    if( sharedData.recipeTermToAdd ) {
        proximityRecipeIndexToUpdate = sharedData.proximityRecipeIndexToUpdate;
        recipe[ proximityRecipeIndexToUpdate ] = proximityCriteria;
    } else if( proximityValue.length > 0 ) {
        recipe.push.apply( recipe, proximityValue );
    }

    var _onOccDataLoadedEvt = eventBus.subscribe( 'occDataLoadedEvent', function() {
        var eventData = {
            recipeTerm:  proximityCriteria,
            proximityRecipeIndexToUpdate: proximityRecipeIndexToUpdate,
            nextActiveView: 'FgfSubset',
            recipeOperator: recipeOperator
        };
        eventBus.publish( 'occmgmt4gf.updateSubsetSharedDataForPanelNavigation', eventData );
        //After occurrences are loaded, we want to trigger getVisibleCommands SOA call.
        eventBus.publish( 'updateCommandContext' );

        eventBus.unsubscribe( _onOccDataLoadedEvt );
    }, 'OccurrenceManagementStateHandler' );

    let newSearchState = { ...searchState.value };
    newSearchState.searchInProgress = true;
    searchState.update( newSearchState );

    // update appliedFilters, clear existing selections and publish event to update PWA and clear filter.
    let occContextValue = {
        clearExistingSelections: true,
        pwaReset: true,
        appliedFilters: appliedFilters,
        updatedRecipe: recipe
    };
    occmgmtUtils.updateValueOnCtxOrState( '', occContextValue, occContext );
};

export let initializeProximityDataFromRecipeTerm = function( sharedData ) {
    let proximityRecipe = sharedData.recipeTermToAdd;
    let criteriaValues = proximityRecipe.criteriaValues;
    return { distanceValue: criteriaValues[criteriaValues.length - 1]  };
};


/**
* initialize
*/
export let initialize = function() {
    var promise = exports.getDistanceUnit();
    if( promise ) {
        promise.then( function( distanceLabel ) {
            distanceUnitLabel = distanceLabel;
        } );
    }
};

/**
* Function to  get the distance unit
*
*  @return{String} distance unit
*/
export let getDistanceText = function() {
    return unitOfMeasurement;
};

export default exports = {
    getFilterValue,
    getDistanceUnit,
    applyProximityFilterInRecipe,
    initialize,
    getDistanceText,
    initializeProximityDataFromRecipeTerm,
    getValidProximityTarget
};

