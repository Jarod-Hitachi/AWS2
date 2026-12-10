// Copyright (c) 2024 Siemens

/**
 * @module js/mbmRecipeService
 */

import discoveryFilterService from 'js/discoveryFilterService';
import occMgmtStateHandler from 'js/occurrenceManagementStateHandler';
import cdmSvc from 'soa/kernel/clientDataModel';
import soaService from 'soa/kernel/soaService';
import _ from 'lodash';
import saveInputWriterService from 'js/saveInputWriterService';
import { constants as mbmConstants } from 'js/mbmConstants';
import appCtxService from 'js/appCtxService';
import messagingService from 'js/messagingService';
import mbmSaveUtils from 'js/mbmSaveUtils';
import { constants as epSaveConstants } from 'js/epSaveConstants';
import mbmUtils from 'js/mbmUtils';
import { constants as epSaveConst } from 'js/epSaveConstants';
import AwPromiseService from 'js/awPromiseService';
import epLoadInputHelper from 'js/epLoadInputHelper';
/**
 * Loads recipe for selected object
 * @param {Object} contextObject selected object
 * @return {Object} response
 */
function loadRecipe( contextObject ) {
    if( !_.isEmpty( contextObject ) && !Array.isArray( contextObject ) || Array.isArray( contextObject && contextObject.length === 1 ) ) {
        let inputObject = Array.isArray( contextObject ) ? contextObject[0] : contextObject;
        let input = getRecipeLoadInput( inputObject );
        return soaService
            .postUnchecked(
                'Internal-MfgBvrCore-2015-03-DataManagement',
                'loadObjectData3',
                input
            )
            .then( function( response ) {
                if( response ) {
                    if( response.hasOwnProperty( 'loadedObjectsMap' ) ) {
                        return {
                            recipes: response.loadedObjectsMap.loadedObject ? response.loadedObjectsMap.loadedObject : null,
                            recipeSupported: response.relatedObjectsMap.RecipeFlags.additionalPropertiesMap2.ShowRecipe[0]
                        };
                    }
                    return {
                        recipeSupported: response.relatedObjectsMap.RecipeFlags.additionalPropertiesMap2.ShowRecipe[0]
                    };
                }
            } );
    }
    return {};
}

/**
 * get Recipe Input
 * @param {Object} contextObject selected object
 * @return {Object}  soa input
 */
function getRecipeLoadInput( contextObject ) {
    const addLoadParams = [
        {
            tagName: 'objectToLoad',
            attributeName: 'objectUid',
            attributeValue: contextObject.uid
        }
    ];
    const loadTypeInputs = epLoadInputHelper.getLoadTypeInputs(
        [ 'MbmBomRecipe' ],
        '',
        '',
        '',
        addLoadParams
    );
    return epLoadInputHelper.getLoadInputJSON( loadTypeInputs );
}

/**
 *
 * @param {*} contextObject object to load recipe
 * @param {*} recipes object to update recipenames.
 * @returns {Object} response
 */
function reloadRecipesAndUpdateRecipeName( contextObject, recipes ) {
    return loadRecipe( contextObject ).then( ( response )=>{
        if ( response  && response.recipes ) {
            updateRecipeNames( recipes, response.recipes );
        }else{
            updateRecipeNames( recipes );
        }
        return response;
    } );
}

/**
 *
 * @param {Object} mbmContext mbmContext
 * @param {String} recipeContext recipeContext
 * @returns {boolean} true if enable otherwise false
 */
function getSmartDiscoveryEnable( mbmContext, recipeContext ) {
    let pciUid = mbmContext.getValue()?.productContextInfo[recipeContext]?.uid;
    if ( pciUid ) {
        const pciModelObject = cdmSvc.getObject( pciUid );
        let supportedFeatures = occMgmtStateHandler.getSupportedFeaturesFromPCI( pciModelObject );
        return supportedFeatures && supportedFeatures.Awb0EnableSmartDiscoveryFeature;
    }
    return false;
}

/**
 *
 * @param {Array} recipes recipes
 */
function updateRecipeNames( recipes, loadedRecipes  ) {
    let updatedRecipes = [];
    if ( loadedRecipes ) {
        _.forEach( loadedRecipes, recipe=>{
            if ( recipe.props && recipe.props.mfg0name && recipe.props.mfg0name.uiValues && !_.isEmpty( recipe.props.mfg0name.uiValues ) ) {
                updatedRecipes.push( recipe.props.mfg0name.uiValues[0] );
            }
        } );
    }

    let cloneRecipes = { ...recipes };
    cloneRecipes.recipeNames = updatedRecipes;
    recipes.update( cloneRecipes );
}

/**
 *
 * @param {Object} mbmContext mbmContext
 * @param {String} recipeContext context from which recipe criteria will be created
 * @returns {Object} an object
 */
function createAndGetOccContextForRecipe( mbmContext, recipeContext ) {
    let pciUid = mbmContext.getValue().productContextInfo[recipeContext].uid;
    const pciModelObject = cdmSvc.getObject( pciUid );
    return {
        productContextInfo:{ uid:pciUid },
        supportedFeatures: occMgmtStateHandler.getSupportedFeaturesFromPCI( pciModelObject ),
        readOnlyFeatures: occMgmtStateHandler.getReadOnlyFeaturesFromPCI( pciModelObject ) || {}
    };
}

/**
 *
 * @param {Object} recipes recipes
 * @param {String} newRecipeName recipe name to be check
 * @param {String} actionType CREATE|EDIT
 * @param {String} existingRecipeName persisted recipeName
 * @returns {boolean} true if unique otherwise false
 */
function isUniqueRecipeName( recipes, newRecipeName, actionType, existingRecipeName ) {
    let isUniqueName = !_.includes( recipes.getValue().recipeNames, newRecipeName.trim() );
    if ( !isUniqueName && actionType === 'EDIT' ) {
        isUniqueName = newRecipeName.trim() === existingRecipeName.trim();
    }
    return isUniqueName;
}
/**
 * Get the data for recipe panel to recipe
 * @param {Object} commandContext commandContext
 * @returns {Object} update commandContext that contains isRecipeCreate flag
 */
function getPanelDataForCreate( commandContext ) {
    return { ...commandContext, isRecipeCreate:true };
}

/**
 * Get the data for recipe panel
 * @param {Object} commandContext to edit recipe
 * @returns {Object} update commandContext that contains isRecipeEdit flag
 */
function getPanelDataForEdit( commandContext ) {
    return { ...commandContext, isRecipeEdit:true };
}

/**
 *
 * @param {Object} occContext occContext
 * @param {Array} selectedRecipe selected recipie
 * @param {boolean} isCreate true for create otherwise false
 * @returns {Object} return input for getSubsetInfo3
 */
function getSubsetInfoSoaInput( occContext, selectedRecipe, isCreate ) {
    let inputs = discoveryFilterService.getSubsetInfoSoaInput( occContext );
    if ( isCreate ) {
        inputs[ 0 ].requestPref.loadMbomRecipe = [ '' ];
    }else if ( selectedRecipe ) {
        inputs[ 0 ].requestPref.loadMbomRecipe = [ selectedRecipe.uid ];
    }

    return { subsetInputs:inputs };
}

/**
 * Get recipes info
 * @param {Object} occContext occContext
 * @param {Array} selectedRecipes selected recipies
 * @param {boolean} isCreate true for create otherwise false
 * @param {Object} searchState atomic data
 * @param {Object} recipeState atomic data
 * @param {Object} sharedData atomic data
 * @returns {Object} object
 */
function getSubsetInfo( occContext, selectedRecipes, isCreate, searchState, recipeState, sharedData ) {
    let selectedRcipe = selectedRecipes && _.isArray( selectedRecipes ) && !_.isEmpty( selectedRecipes ) ? selectedRecipes[0] : null;
    let inputs = getSubsetInfoSoaInput( occContext, selectedRcipe, isCreate );
    let promise = soaService.postUnchecked( 'Internal-ActiveWorkspaceBom-2019-12-OccurrenceManagement', 'getSubsetInfo3', inputs );
    return promise.then( function( response ) {
        if( response && response.filterOut && response.filterOut.length > 0 ) {
            let positionDesignator =  getRemovedRecipeInfoFromSoa( response.filterOut[0].searchFilterCategories, response.filterOut[0].searchFilterMap, 'BOMLine.bl_position_designator' );
            let usageAddress =  getRemovedRecipeInfoFromSoa( response.filterOut[0].searchFilterCategories, response.filterOut[0].searchFilterMap, 'BOMLine.bl_usage_address' );
            let searchStates = discoveryFilterService.processGetSubsetInfoSoaResponse( response, searchState, sharedData, occContext );
            let recipeStates = discoveryFilterService.getRecipeStateFromSoa( response, searchState, recipeState, sharedData, occContext );
            searchStates.searchFilterCategories = null; // setting null to remove filter category
            return {
                searchState:searchStates,
                recipeState:recipeStates,
                positionDesignator:positionDesignator,
                usageAddress:usageAddress,
                recipeName: !isCreate && selectedRcipe ? selectedRcipe.props.mfg0name.uiValue : ''
            };
        }
        return response;
    } );
}

/**
 *
 * @param {Array} categories array of category
 * @param {Object} values contains value of each category
 * @param {String} propName property name
 * @returns {Object} removed category info
 */
function getRemovedRecipeInfoFromSoa( categories, values, propName ) {
    let category = _.remove( categories, ( cat )=>{ return cat.internalName === propName; } );

    if ( category && !_.isEmpty( category ) ) {
        let filterValues = values[propName];
        delete values[propName];
        return {
            category: category[0],
            filterValues: filterValues || [],
            defaultValue: filterValues.length > 0 && filterValues[0].stringDisplayValue ? filterValues[0].stringDisplayValue : ''
        };
    }
    return null;
}

/**
 * Resolves selected recipes
 * @param {Object} recipeObjects selected recipes
 * @param {Object} context command context
 * @return {Object} response
 */
function resolveRecipe( recipeObjects, context ) {
    let mbomSelection = Array.isArray( context.contextObject ) ? context.contextObject[0] : context.contextObject;
    let saveInput = getResolveRecipeInput( recipeObjects, mbomSelection.uid, context.mbmContext );
    return callSaveData4Soa( saveInput ).then( function( response ) {
        if ( response.ServiceData && response.ServiceData.partialErrors ) {
            const err = messagingService.getSOAErrorMessage( response.ServiceData );
            return {
                hasPartialError: true,
                errorMessage: err
            };
        }
        let parentChildrenInfos = getParentChildInfo( response );
        return {
            parentChildrenInfos: parentChildrenInfos
        };
    } );
}

/**
 * Get resolve recipe Input
 * @param {Object} recipeObjects selected recipes
 * @param {String} mbomSelectionUid mbom Tree selection uid
 * @param {Object} mbmContext mbm context
 * @return {Object}  soa input
 */
function getResolveRecipeInput( recipeObjects, mbomSelectionUid, mbmContext ) {
    const saveInputWriter = saveInputWriterService.get();
    let sortPropertyName = getSortPropertyNames();
    let sortOrder = getSortOrder();
    let recipeObjUids = [];
    recipeObjects.forEach( ( obj ) => recipeObjUids.push( obj.uid ) );
    let scope = getScope( mbmContext, true );
    let sessionEntry = getSessionEntryForSoaInput( mbmContext, scope );
    let objectsToModifyEntry = {
        ResolveRecipe: {
            nameToValuesMap: {
                SelectedElements: [ mbomSelectionUid ],
                EbomScopeElements: scope[mbmConstants.EBOM_CONTEXT],
                RecipeObjUids: recipeObjUids,
                SortPropertyName:sortPropertyName,
                SortOrder:sortOrder
            }
        }
    };

    saveInputWriter.addEntryToSection( epSaveConstants.OBJECTS_TO_MODIFY, objectsToModifyEntry );

    saveInputWriter.addEntryToSection( epSaveConstants.SESSION, sessionEntry );
    let relatedObjects = [];
    relatedObjects.push( cdmSvc.getObject( mbomSelectionUid ) );
    saveInputWriter.addRelatedObjects( relatedObjects );

    return saveInputWriterService.getSaveInput( saveInputWriter );
}


/**
 * Get data for Property Name
 * @return {Array} sort Property Name
 */
function getSortPropertyNames() {
    if ( appCtxService.ctx.mbomContext.sortCriteria && appCtxService.ctx.mbomContext.sortCriteria.length > 0 ) {
        return [ appCtxService.ctx.mbomContext.sortCriteria[0].fieldName ];
    }
    return [ '' ];
}

/**
 * Get data for sort order
 * @return {Array} sort order
 */
function getSortOrder() {
    if ( appCtxService.ctx.mbomContext.sortCriteria && appCtxService.ctx.mbomContext.sortCriteria.length > 0 ) {
        return [ appCtxService.ctx.mbomContext.sortCriteria[0].sortDirection ];
    }
    return [ '' ];
}

/**
 * Returns parent Children Info
 * @param {Object} response save soa response
 * @returns {Object} Object
 */
function getParentChildInfo( response ) {
    let parentChildrenInfos = [];
    if ( response && response.saveEvents && response.saveEvents.length > 0 ) {
        response.saveEvents.forEach( event => {
            if ( event.eventType === 'addedToRelation' ) {
                let objInfo = {};
                const ids = event.eventObjectUid.split( '##' );
                const stableId = ids[1].replace( /\//g, ':' );
                let parentModelObject = cdmSvc.getObject( ids[0] );
                objInfo.parentInfo = {
                    displayName: parentModelObject.props.object_string.uiValues[0],
                    occurrenceId: parentModelObject.uid,
                    stableId: stableId
                };
                let childrenInfo = [];
                event.eventData.forEach( id => {
                    const ids = id.split( '##' );
                    const stableId = ids[1].replace( /\//g, ':' );
                    let childModelObject = cdmSvc.getObject( ids[0] );
                    childrenInfo.push( {
                        displayName: childModelObject.props.object_string.uiValues[0],
                        occurrenceId: childModelObject.uid,
                        stableId: stableId
                    } );
                } );
                objInfo.childrenInfo = childrenInfo;
                parentChildrenInfos.push( objInfo );
            }
        } );
    }
    return parentChildrenInfos;
}

/**
 *
 * @param {Object} mbmContext mbmContext
 * @param {Object} contextObjects object on which to attach recipe
 * @param {String} actionType ADD/EDIT
 * @param {Array} recipes of recipe criteria
 * @param {String} recipeName name of the recipe
 * @param {Object} usageAddress usageAddress
 * @param {Object} positionDesignator positionDesignator
 * @returns {Object} promise
 */
function saveRecipe( mbmContext, contextObjects, actionType, recipes, recipeName, usageAddress, positionDesignator ) {
    if ( !contextObjects || _.isEmpty( contextObjects ) ) {
        return AwPromiseService.reject();
    }
    let contextObj = contextObjects[0];
    if ( !contextObj && _.isEmpty( contextObj ) || !contextObj.uid ) {
        return AwPromiseService.reject();
    }
    let contextUid = contextObj.uid;
    let nameValueProp = {
        name: [ recipeName ]
    };
    nameValueProp.action = [ actionType ];
    nameValueProp = Object.assign( nameValueProp, getNameValueProp( recipes ) );
    let usageAddrsInput = getMfgRecipeInput( usageAddress, mbmConstants.MBM_USAGE_ADDRESS );
    if ( usageAddrsInput ) {
        nameValueProp = Object.assign( nameValueProp, usageAddrsInput );
    }

    let posDesigInput = getMfgRecipeInput( positionDesignator, mbmConstants.MBM_POSITION_DESIGNATOR );
    if ( posDesigInput ) {
        nameValueProp = Object.assign( nameValueProp, posDesigInput );
    }

    let saveInput = getSaveRecipeSoaInput( contextUid, actionType, nameValueProp, mbmContext );
    return callSaveData4Soa( saveInput ).then( response=>{
        if ( response.ServiceData && response.ServiceData.partialErrors ) {
            const err = messagingService.getSOAErrorMessage( response.ServiceData );
            return {
                hasPartialError: true,
                errorMessage: err
            };
        }
        return response;
    } );
}

/**
 *
 * @param {Object} input soa input
 * @returns {Promise} promise
 */
function callSaveData4Soa( input ) {
    return soaService.postUnchecked( 'Internal-MfgBvrCore-2022-12-DataManagement', 'saveData4',
        input );
}
/**
 *
 * @param {Array} recipes  recipes
 * @returns{Object} key value map
 */
function getNameValueProp( recipes ) {
    let nameValues = {};
    if( recipes && _.isArray( recipes.recipe ) && !_.isEmpty( recipes.recipe ) ) {
        let keys = Object.keys( recipes.recipe[0] );
        recipes.recipe.forEach(  recipe  => {
            keys.forEach( key=>{
                let allValues = nameValues[key];
                if ( !allValues ) {
                    allValues = [];
                    nameValues[key] = allValues;
                }
                allValues.push( getFormatedValue( recipe[key] ) );
            } );
        } );
    }
    return nameValues;
}
/**
 *
 * @param {String} contextUid contextUid uid to attach recipe
 * @param {String} actionType ADD/EDIT
 * @param {Object} inputMap map of key value
 * @param {Object} mbmContext map of key value
 * @returns {Object} soa inpur
 */
function getSaveRecipeSoaInput( contextUid, actionType, inputMap, mbmContext ) {
    let saveInputWriter = saveInputWriterService.get();
    let entry = {
        Object : saveInputWriter.prepareNameToValuesMap( { id: [ contextUid ] } ),
        Recipe: saveInputWriter.prepareNameToValuesMap( inputMap )
    };

    saveInputWriter.addEntryToSection( epSaveConst.OBJECTS_TO_MODIFY, entry );
    let scope = getScope( mbmContext, false );
    let sessionEntry = getSessionEntryForSoaInput( mbmContext, scope );
    saveInputWriter.addEntryToSection( epSaveConstants.SESSION, sessionEntry );

    return saveInputWriterService.getSaveInput( saveInputWriter );
}

/**
 *
 * @param {Object} mbmContext mbmContext
 * @param {*} scope scope
 * @returns {Object} session entry object
 */
function getSessionEntryForSoaInput( mbmContext, scope ) {
    let pci = mbmUtils.getContextValue( mbmContext, mbmConstants.MBM_PRODUCT_CONTEXT_INFO );
    let ebomPci = pci[mbmConstants.EBOM_CONTEXT].uid;
    let mbomPci = pci[mbmConstants.MBOM_CONTEXT].uid;

    let ebomScope = scope[mbmConstants.EBOM_CONTEXT];
    let mbomScope = scope[mbmConstants.MBOM_CONTEXT];
    return mbmSaveUtils.getEntryForSessionSection( [ 'false' ], [ ebomPci ], [ mbomPci ], ebomScope, mbomScope );
}
/**
 *
 * @param {Object} mbmContext mbmContext
 * @param {boolean} considerFocusMode true if focusmode consider otherwise false
 * @returns {Object} scope
 */
function getScope( mbmContext, considerFocusMode ) {
    let ebomScope = [];
    let mbomScope = [];
    let topElement = mbmUtils.getContextValue( mbmContext, mbmConstants.MBM_TOP_ELEMENT );
    let mbmFocusModeSelected = mbmUtils.getContextValue( mbmContext, mbmConstants.MBM_FOCUS_MODE );
    let selectedScope = mbmUtils.getContextValue( mbmContext, mbmConstants.MBM_SELECTED_SCOPE );
    if ( considerFocusMode && mbmFocusModeSelected ) {
        ebomScope = mbmUtils.getContextValue( mbmContext, mbmConstants.MBM_EBOMFOCUSED_SCOPE_UID ).ebomContext;
        selectedScope.mbomContext.forEach( ( obj ) => mbomScope.push( obj.uid ) );
    } else {
        ebomScope.push( topElement[mbmConstants.EBOM_CONTEXT].uid );
        mbomScope.push( topElement[mbmConstants.MBOM_CONTEXT].uid );
    }
    let scope = {};
    scope[mbmConstants.EBOM_CONTEXT] = ebomScope;
    scope[mbmConstants.MBOM_CONTEXT] = mbomScope;
    return scope;
}
/**
 *
 * @param {Object} mfgProperty mfgProperty
 * @param {String} propName propName
 * @returns {Object} mfg recipe input
 */
function getMfgRecipeInput( mfgProperty, propName ) {
    if ( mfgProperty && mfgProperty.defalutValue !== mfgProperty.updatedValue && !_.isEmpty( mfgProperty.updatedValue ) ) {
        let recipe = {};
        recipe[propName] = [ mfgProperty.updatedValue ];
        return recipe;
    }
    return null;
}
/**
 *
 * @param {Object} values values
 * @returns {Object};
 */
function getFormatedValue( values ) {
    if( !values || _.isEmpty( values ) ) {
        return '';
    }
    if ( _.isArray( values ) ) {
        return _.join( values, '^' );
    }

    return values;
}

/**
 *
 * @param {Object} input delete soa input
 * @returns {Promise} promise
 */
function callDeleteRecipeSoa( input ) {
    return soaService.postUnchecked( 'Manufacturing-2014-12-StructureSearch', 'deleteAssignmentRecipes',
        input );
}

/**
 * Removes selected recipes
 * @param {Object} recipeObjects selected recipes
 * @return {Object} response
 */
function removeRecipe( recipeObjects ) {
    let removeInput = {
        recipes:recipeObjects,
        appKey :'Mfg0AssignmentRecipe'
    };
    return callDeleteRecipeSoa( removeInput ).then( function( response ) {
        return response;
    } );
}

export default {
    loadRecipe,
    getSmartDiscoveryEnable,
    updateRecipeNames,
    reloadRecipesAndUpdateRecipeName,
    getPanelDataForCreate,
    getPanelDataForEdit,
    createAndGetOccContextForRecipe,
    getSubsetInfo,
    isUniqueRecipeName,
    resolveRecipe,
    saveRecipe,
    removeRecipe
};
