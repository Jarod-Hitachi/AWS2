// Copyright (c) 2022 Siemens

/**
 * @module js/mbmRemoveService
 */
import appCtxService from 'js/appCtxService';
import mbmSaveUtils from 'js/mbmSaveUtils';
import _ from 'lodash';
import epSaveService from 'js/epSaveService';
import saveInputWriterService from 'js/saveInputWriterService';
import messagingService from 'js/messagingService';
import eventBus from 'js/eventBus';
import { constants as epSaveConstants } from 'js/epSaveConstants';
import aceContextStateMgmtService from 'js/aceContextStateMgmtService';
import localeService from 'js/localeService';
import cdm from 'soa/kernel/clientDataModel';
import { constants as mbmConstants } from 'js/mbmConstants';
import mfgNotificationUtils from 'js/mfgNotificationUtils';
import mbmUtils from 'js/mbmUtils';
import TypeDisplayNameService from 'js/typeDisplayName.service';
import objectToCSIDGeneratorService from 'js/aceObjectToCSIDGeneratorService';
import mbmPackUnpackService from 'js/mbmPackUnpackService';
import AwPromiseService from 'js/awPromiseService';

/**
 * performs save SOA call
 * @param {String} viewToReact contextKey
 * @param {Object} mbmContext mbmContext
 * @param {Array} removedElements array of removed objects
 * @param {Boolean} asyncMode boolean value true or false for calling async savedata3
 * @returns {Promise} promise
 */
function removeElements( viewToReact, mbmContext, removedElements, asyncMode, taskBarContext ) {
    if ( removedElements ) {
        let ispackLineRemoved = [];
        let additionalData = new Object();
        let objToUpdate = mbmUtils.getValueToUpdate( true, mbmConstants.MBM_MODIFICATION_PROGRESS );
        mbmUtils.updateValueToContext( mbmContext, objToUpdate );
        let removeInput = getRemoveInput( mbmContext, removedElements, mbmConstants.EBOM_CONTEXT, mbmConstants.MBOM_CONTEXT, [ 'false' ], asyncMode, taskBarContext, ispackLineRemoved );

        return epSaveService.performSaveChangesCall( removeInput ).then( function( response ) {
            if ( !asyncMode ) {
                if ( removedElements.length > 1 && removedElements.length > mbmSaveUtils.getRemovedElements( response ).length ) {
                    let msg;
                    localeService.getTextPromise( 'mbmMessages' ).then(
                        function( localizedText ) {
                            msg = localizedText.mbmSomePartRemovalFailed;
                            messagingService.showError( msg, null, null, getCloseButton( localizedText.mbmClose ) );
                        } );
                } else if ( response.ServiceData.hasOwnProperty( 'partialErrors' ) && response.ServiceData.partialErrors.length > 0 ) {
                    objToUpdate = mbmUtils.getValueToUpdate( false, mbmConstants.MBM_MODIFICATION_PROGRESS );
                    mbmUtils.updateValueToContext( mbmContext, objToUpdate );

                    var err = messagingService.getSOAErrorMessage( response.ServiceData );
                    localeService.getTextPromise( 'mbmMessages' ).then(
                        function( localizedText ) {
                            messagingService.showError( err, null, null, getCloseButton( localizedText.mbmClose ) );
                        } );
                    return err;
                }
                let removedObjects = mbmSaveUtils.getRemovedElements( response );
                let source = mbmSaveUtils.getSource( response );
                let target = mbmSaveUtils.getTarget( response );

                if ( removedObjects.length > 0 ) {
                    aceContextStateMgmtService.updateActiveContext( viewToReact );
                    eventBus.publish( 'cdm.deleted', {
                        deletedObjectUids: removedObjects
                    } );
                    //Deselect removed elements from selection model
                    eventBus.publish( 'mbm.removeElementSelectionEvent', {
                        elementsToDeselect: removedObjects,
                        viewToReact: viewToReact,
                        silentSelection: true
                    } );
                    let selectionModel = mbmUtils.getContextValue( mbmContext, 'selectionModel' )[viewToReact];
                    let vmc = mbmUtils.getContextValue( mbmContext, mbmConstants.MBM_VMC );
                    if ( selectionModel ) {
                        const dp = selectionModel.getDpListener();
                        let selectedObjs = dp.selectedObjects;
                        if ( selectedObjs && selectedObjs.length ) {
                            selectionModel.setSelection( [ vmc[viewToReact].loadedVMObjects[0] ] );
                            selectionModel.setSelection( [] );
                        }
                    }
                    if ( ispackLineRemoved.length > 0 ) {
                        eventBus.publish( 'acePwa.reset', { retainTreeExpansionStates: true, viewToReset: 'mbomContext', silentReload: true } );
                    }
                    let removedCsids = removedElements.map( removedElement=>objectToCSIDGeneratorService.getCloneStableIdChain( removedElement ) );
                    additionalData = { itemsRemoved: removedCsids, removedObjects: removedElements };
                }
                let saveSuccessEventEventData = {
                    actionType: mbmConstants.REMOVE,
                    removedObjects: removedObjects,
                    source: source,
                    target: target
                };
                eventBus.publish( 'mbm.saveSuccessEvent', { contextData: saveSuccessEventEventData } );
                objToUpdate = mbmUtils.getValueToUpdate( false, mbmConstants.MBM_MODIFICATION_PROGRESS );
                mbmUtils.updateValueToContext( mbmContext, objToUpdate );
                eventBus.publish( 'sv.reload3DViewer', { viewerContext: 'awStructureCompareViewer', occmgmtContextNameKey: viewToReact, additionalData: additionalData } );
                return saveSuccessEventEventData;
            }
            return;
        }, function( error ) {
            objToUpdate = mbmUtils.getValueToUpdate( false, mbmConstants.MBM_MODIFICATION_PROGRESS );
            mbmUtils.updateValueToContext( mbmContext, objToUpdate );

            if ( removedElements.length === 1 ) {
                let msg = '';
                localeService.getTextPromise( 'mbmMessages' ).then(
                    function( localizedText ) {
                        msg = msg.concat( localizedText.mbmSinglePartRemovalFailed.replace( '{0}', cdm.getObject( removedElements[0].props.awb0Parent.dbValues[0] ).props.object_string
                            .uiValues[0] ) );
                        messagingService.showError( msg, null, null, getCloseButton( localizedText.mbmClose ) );
                    } );
                return msg;
            } else if ( removedElements.length > 1 ) {
                let msg;
                localeService.getTextPromise( 'mbmMessages' ).then(
                    function( localizedText ) {
                        msg = localizedText.mbmSomePartRemovalFailed;
                        messagingService.showError( msg, null, null, getCloseButton( localizedText.mbmClose ) );
                    } );
                return msg;
            }
        } );
    }
}
/**
 * Get save SOA input
 * @param {Object} mbmContext mbmContext
 * @param {Array} removeElements array of removed objects
 * @param {String} sourceContextKey context key of source
 * @param {String} targetContextKey context key of target
 * @param {String} performCheck  performCheck flag
 * @param {Boolean} asyncMode boolean value true or false for calling async savedata3
 * @return {Object} soa input
 */
function getRemoveInput( mbmContext, removeElements, sourceContextKey, targetContextKey, performCheck, asyncMode, taskBarContext, ispackLineRemoved ) {
    if ( removeElements && sourceContextKey && targetContextKey && performCheck ) {
        let relatedObjects = [];
        _.forEach( removeElements, function( removeElement ) {
            relatedObjects.push( removeElement );
        } );

        let saveInputWriter = saveInputWriterService.get();

        let removeElementsIds = [];
        _.forEach( removeElements, function( removeElement ) {
            removeElementsIds.push( removeElement.uid );
        } );
        //code for packed line
        let packedPartsSelectedInGraphics = [];
        let acePartialSelection = appCtxService.getCtx( targetContextKey + '.acePartialSelection' );
        if ( acePartialSelection && acePartialSelection.partialSelectionInfo ) {
            for ( let packlineSelectedFromGraphics of acePartialSelection.partialSelectionInfo.keys() ) {
                removeElementsIds.push( packlineSelectedFromGraphics );
                if ( packlineSelectedFromGraphics === acePartialSelection.partialSelectionInfo.get( packlineSelectedFromGraphics ) ) {
                    packedPartsSelectedInGraphics.push( packlineSelectedFromGraphics );
                    ispackLineRemoved.push( packlineSelectedFromGraphics );
                }
            }
        }

        const topElements = mbmUtils.getContextValue( mbmContext, mbmConstants.MBM_TOP_ELEMENT );
        let ebomScope = topElements[sourceContextKey] ? topElements[sourceContextKey].uid : null;
        let mbomScope = topElements[sourceContextKey] ? topElements[targetContextKey].uid : null;

        const pcis = mbmUtils.getContextValue( mbmContext, mbmConstants.MBM_PRODUCT_CONTEXT_INFO );
        let ebomPci = pcis[sourceContextKey] ? pcis[sourceContextKey].uid : null;
        let mbomPci = pcis[sourceContextKey] ? pcis[targetContextKey].uid : null;

        let ObjectsToModifyEntry;
        ObjectsToModifyEntry = mbmSaveUtils.getEntryForRemove( removeElementsIds, packedPartsSelectedInGraphics );
        saveInputWriter.addEntryToSection( epSaveConstants.OBJECTS_TO_MODIFY, ObjectsToModifyEntry );

        let sessionEntry = mbmSaveUtils.getEntryForSessionSection( performCheck, [ ebomPci ], [ mbomPci ], [ ebomScope ], [ mbomScope ] );
        let mbmOnDemandCompareInfo = mbmUtils.getContextValue( taskBarContext, mbmConstants.MBM_ONDEMAND_COMPARE );
        let mbmFocusModeSelected = mbmUtils.getContextValue( mbmContext, mbmConstants.MBM_FOCUS_MODE );
        if ( mbmOnDemandCompareInfo && mbmOnDemandCompareInfo.showAssignmentState && mbmOnDemandCompareInfo.OnDemandCompareSelected === false || appCtxService.ctx.preferences.MBMEnableBOMFiltering && appCtxService.ctx.preferences.MBMEnableBOMFiltering[0] === 'true' && ( typeof mbmFocusModeSelected === 'undefined' || mbmFocusModeSelected === false ) ) {
            mbmSaveUtils.addPerformCompareEntryToSession( sessionEntry, 'false' );
        }
        saveInputWriter.addEntryToSection( epSaveConstants.SESSION, sessionEntry );
        saveInputWriter.addRelatedObjects( relatedObjects );
        if ( asyncMode ) {
            saveInputWriter.addAsyncMode( asyncMode );
        }

        return saveInputWriterService.getSaveInput( saveInputWriter );
    }
    return {};
}

/**
 * Check if the parent is included in selection
 * @param {Array} removeElements array of removed objects
 *  @param {Object} topElement topElement
 * @return {Boolean} root included or not
 */
export let evaluateRemoveObjects = function( removeElements, topElement ) {
    let evaluatedObject = {
        isRootIncluded: false,
        objectsToRemove: []
    };
    if ( removeElements ) {
        _.forEach( removeElements, function( removeElement ) {
            if ( topElement && removeElement.uid === topElement.uid ) {
                evaluatedObject.isRootIncluded = true;
            } else {
                evaluatedObject.objectsToRemove.push( removeElement );
            }
        } );
    }
    return evaluatedObject;
};

/**
 * return Array of button
 * @param {String} buttonName localized name of button
 * @return {Array} Array of button
 */
function getCloseButton( buttonName ) {
    let buttonArray = [];
    buttonArray.push( mfgNotificationUtils.createButton( buttonName, function( callBack ) {
        callBack.close();
    } ) );
    return buttonArray;
}

/**
 * Returns save soa input
 * @param {Array} sourceObjects source Objects
 * @param {Object} mbmContext mbmContext
 * @returns {Object} Object
 */
function getSaveInput( sourceObjects, mbmContext ) {
    const saveInputWriter = saveInputWriterService.get();
    let sortPropertyName = mbmPackUnpackService.getSortPropertyNames();
    let sortOrder = mbmPackUnpackService.getSortOrder();
    let sourceObjectsIds = [];
    sourceObjectsIds.push( sourceObjects.uid );
    let objectsToModifyEntry = {
        RemoveLevel: {
            nameToValuesMap: {
                RemoveLevelElement: sourceObjectsIds,
                SortPropertyName: sortPropertyName,
                SortOrder: sortOrder
            }
        }
    };

    saveInputWriter.addEntryToSection( epSaveConstants.OBJECTS_TO_MODIFY, objectsToModifyEntry );
    let pci = mbmUtils.getContextValue( mbmContext, mbmConstants.MBM_PRODUCT_CONTEXT_INFO );
    let topElement = mbmUtils.getContextValue( mbmContext, mbmConstants.MBM_TOP_ELEMENT );
    let ebomPci = pci[mbmConstants.EBOM_CONTEXT].uid;
    let mbomPci = pci[mbmConstants.MBOM_CONTEXT].uid;
    let ebomScope = [];
    let mbomScope = [];
    let mbmFocusModeSelected = mbmUtils.getContextValue( mbmContext, mbmConstants.MBM_FOCUS_MODE );
    if ( mbmFocusModeSelected ) {
        ebomScope.push(  mbmContext.topElement.ebomContext.uid );
        mbmContext.selectedScope.mbomContext.forEach( ( obj ) => mbomScope.push( obj.uid ) );
    } else {
        ebomScope.push( topElement[mbmConstants.EBOM_CONTEXT].uid );
        mbomScope.push( topElement[mbmConstants.MBOM_CONTEXT].uid );
    }
    let sessionEntry = mbmSaveUtils.getEntryForSessionSection( [ 'true' ], [ ebomPci ], [ mbomPci ], ebomScope, mbomScope );
    saveInputWriter.addEntryToSection( epSaveConstants.SESSION, sessionEntry );
    let relatedObjects = [];

    sourceObjectsIds.forEach( ( id ) => relatedObjects.push( cdm.getObject( id ) ) );

    saveInputWriter.addRelatedObjects( relatedObjects );

    return saveInputWriterService.getSaveInput( saveInputWriter );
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
                const ids = event.eventObjectUid;
                let parentModelObject = cdm.getObject( ids );
                objInfo.parentInfo = {
                    displayName: parentModelObject.props.object_string.uiValues[0],
                    occurrenceId: parentModelObject.uid
                };
                let childrenInfo = [];
                event.eventData.forEach( id => {
                    const ids = id;
                    let childModelObject = cdm.getObject( ids );
                    childrenInfo.push( {
                        displayName: childModelObject.props.object_string.uiValues[0],
                        occurrenceId: childModelObject.uid

                    } );
                } );
                objInfo.childrenInfo = childrenInfo;
                parentChildrenInfos.push( objInfo );
            }
        } );
    }
    return parentChildrenInfos;
}

let _getAddElementData = function( currContext, reloadContent, contextKey, childOccurrencesUids, response ) {
    let objectsToAdd = [];
    let childOccurrences = [];
    let newElements = mbmSaveUtils.getNewElements( response );
    for( let i = 0; i <= newElements.length - 1; i++ ) {
        objectsToAdd.push( { uid: newElements[ i ] } );
    }
    for( let i = 0; i <= childOccurrencesUids.length - 1; i++ ) {
        childOccurrences.push( _getChildOccurrence( childOccurrencesUids[ i ] ) );
    }

    let addElementResponse = {
        reloadContent: reloadContent,
        selectedNewElementInfo: {
            newElements: objectsToAdd,
            pagedOccurrencesInfo: {
                childOccurrences: childOccurrences
            }
        },
        newElementInfos: [],
        ServiceData:{
            updated:{}
        }
    };
    return {
        objectsToSelect: objectsToAdd,
        addElementResponse: addElementResponse,
        addElementInput: currContext.addElementInput,
        viewToReact: contextKey
    };
};
/**
 * Get children Occurrences
 * @param {String} contextKey context key of the view
 *@return {Object} children Occurrences
 */
let _getChildOccurrence = function( id ) {
    return {
        displayName: id.displayName,
        occurrenceId: id.occurrenceId
    };
};
/**
 * Performs remove level operation
 */
function removeLevel( mbmContext, selectedObjects, contextKey ) {
    let deferred = AwPromiseService.instance.defer();
    let objToUpdate = mbmUtils.getValueToUpdate( true, mbmConstants.MBM_MODIFICATION_PROGRESS );
    mbmUtils.updateValueToContext( mbmContext, objToUpdate );
    let sourceObjects = selectedObjects;
    let saveInput = getSaveInput( sourceObjects, mbmContext );
    epSaveService.performSaveChangesCall( saveInput ).then( function( response ) {
        if ( response.ServiceData.hasOwnProperty( 'partialErrors' ) && response.ServiceData.partialErrors.length > 0 ) {
            objToUpdate = mbmUtils.getValueToUpdate( false, mbmConstants.MBM_MODIFICATION_PROGRESS );
            mbmUtils.updateValueToContext( mbmContext, objToUpdate );
            var err = messagingService.getSOAErrorMessage( response.ServiceData );
            messagingService.showError( err );
            deferred.reject( err );
        } else {
            let parentChildrenInfos = getParentChildInfo( response );
            let source = mbmSaveUtils.getSource( response );
            let target = mbmSaveUtils.getTarget( response );
            let removedLevelObjects = getRemovedLevelElements( response );
            let currContext = appCtxService.getCtx( contextKey );
            let addElementEventData = _getAddElementData( currContext, false, 'mbomContext', parentChildrenInfos[0].childrenInfo, response  );
            if ( removedLevelObjects && removedLevelObjects.length > 0 ) {
                eventBus.publish( 'cdm.deleted', {
                    deletedObjectUids: removedLevelObjects
                } );
                //Deselect removed elements from selection model
                eventBus.publish( 'mbm.removeElementSelectionEvent', {
                    elementsToDeselect: removedLevelObjects,
                    viewToReact: contextKey,
                    silentSelection: true
                } );
            }
            let saveSuccessEventData = {
                source: source,
                target: target,
                removedObjects: removedLevelObjects,
                parentChildrenInfos: parentChildrenInfos,
                addedObjects: addElementEventData
            };
            objToUpdate = mbmUtils.getValueToUpdate( false, mbmConstants.MBM_MODIFICATION_PROGRESS );
            mbmUtils.updateValueToContext( mbmContext, objToUpdate );
            deferred.resolve( saveSuccessEventData );
        }
    }, function( error ) {
        let objToUpdate = mbmUtils.getValueToUpdate( false, mbmConstants.MBM_MODIFICATION_PROGRESS );
        mbmUtils.updateValueToContext( mbmContext, objToUpdate );
        var err = messagingService.getSOAErrorMessage( error );
        messagingService.showError( err );
        deferred.reject( err );
    } );
    return deferred.promise;
}
/**
 * Get removed elements uids
 * @param {response} response SOA response
 * @return {Array} removed elements uids
 */
function performPostRemoveLevelAction( removedElements, contextKey ) {
    let updatedParentElement = cdm.getObject( removedElements.parentChildrenInfos[0].parentInfo.occurrenceId );
    let removedObjects = [];
    _.forEach( removedElements.removedObjects, function( removeElement ) {
        removedObjects.push( cdm.getObject( removeElement ) );
    } );
    var eventData = {
        objectsToSelect: removedElements.addedObjects.objectsToSelect,
        addElementResponse: removedElements.addedObjects.addElementResponse,
        viewToReact: contextKey,
        updatedParentElement: updatedParentElement,
        removedObjects: removedObjects
    };
    let selectedVMOs = removedElements.addedObjects.addElementResponse.selectedNewElementInfo.newElements.map( selection => cdm.getObject( selection.uid ) );
    var eventDataForSelection = {
        objectsToSelect: selectedVMOs,
        viewToReact: contextKey
    };
    eventBus.publish( 'aceElementsSelectionUpdatedEvent', eventDataForSelection );

    eventBus.publish( 'addElement.elementsAdded', eventData );
    eventBus.publish( 'mbomTreeTable.plTable.clientRefresh' );
}
/**
 * Get removed elements uids
 * @param {response} response SOA response
 * @return {Array} removed elements uids
 */
function getRemovedLevelElements( response ) {
    let deletedObjectUid = [];
    if ( response && response.saveEvents && response.saveEvents.length > 0 ) {
        response.saveEvents.forEach( event => {
            if ( event.eventType === 'delete' ) {
                deletedObjectUid.push( event.eventObjectUid );
            }
        } );
    }
    return deletedObjectUid;
}

/**
 * Get removed elements uids
 * @param {selectedElement} selectedElement
 * @param {commandContext} commandContext
 * @return {Object} removeLevelinfo
 */
function getevaluatedRemoveLevelInfo( selectedElement, commandContext ) {
    var removeLevelinfo = {
    };
    if( commandContext.mbmContext.selectedObjects.mbomContext[0].props.mbm0AssignmentDomain.uiValues.length !== 0 ) {
        removeLevelinfo.assignmentDomainNotSupported = true;
        return removeLevelinfo;
    }
    return mbmUtils.getParentChildNameForSelectedObject( selectedElement );
}
export default {
    removeElements,
    getRemoveInput,
    evaluateRemoveObjects,
    removeLevel,
    getevaluatedRemoveLevelInfo,
    performPostRemoveLevelAction
};
