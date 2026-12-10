// Copyright (c) 2022 Siemens

/**
 * @module js/mbmAssignPartsHandler
 */
import appCtxSvc from 'js/appCtxService';
import aceContextStateMgmtService from 'js/aceContextStateMgmtService';
import aceAddElementService from 'js/aceAddElementService';
import mbmSaveService from 'js/mbmSaveService';
import { constants as mbmConstants } from 'js/mbmConstants';
import cdm from 'soa/kernel/clientDataModel';
import eventBus from 'js/eventBus';
import messagingService from 'js/messagingService';
import localeService from 'js/localeService';
import TypeDisplayNameService from 'js/typeDisplayName.service';
import AwPromiseService from 'js/awPromiseService';
import mfgNotificationUtils from 'js/mfgNotificationUtils';
import dmSvc from 'soa/dataManagementService';
import mbmUtils from 'js/mbmUtils';
import mfeVMOService from 'js/services/mfeViewModelObjectLifeCycleService';
import dataMgmtService from 'soa/dataManagementService';
/**
 * Performs assign part operation
 * @param {String} contextKey contextKey
 * @param {Object} mbmContext mbmContext
 * @param {Array} sourceObjects array of source Objects
 * @param {Object} targetObject target object
 * @param {String} actionType specifies action Move or Add
 * @param {Boolean} asyncMode if true execute in background otherwise false
 * @param {Boolean} taskBarContext taskBarContext
 * @param {Boolean} mfgRep mfgRep
 * @returns {Object} Object
 */
function assignFromEbomToMbom( contextKey, mbmContext, sourceObjects, targetObject, actionType, asyncMode, taskBarContext, mfgRep ) {
    return _saveChanges( contextKey, mbmContext, sourceObjects, targetObject, actionType, {}, mfgRep, asyncMode, taskBarContext );
}
/**
 * @param {String} contextKey contextKey
 * @param {Object} mbmContext mbmContext
 * @param {Object} sourceObjects sourceObjects
 * @param {Object} targetObject targetObject
 * @param {String} actionType actionType
 * @returns {Promise} promise
 */
function evaluateAssignFromEbomToMbom( contextKey, mbmContext, sourceObjects, targetObject, actionType ) {
    let deferred = AwPromiseService.instance.defer();

    let evaluatedObject = {
        sourceObjects: sourceObjects,
        targetObject: targetObject,
        actionType: actionType,
        hasMfgRep: appCtxSvc.ctx.preferences.MBMEnableModularMBOM[ 0 ] && hasMfgRep( sourceObjects ),
        hasMultipleMfgRep: false
    };
    if( evaluatedObject.hasMfgRep ) {
        getMfgRepInfo( sourceObjects ).then( function( result ) {
            evaluatedObject.objWithMultipleMfeRepInfo = result.objWithMultipleMfeRepInfo;
            evaluatedObject.objWithoutMfgRep = result.objWithoutMfgRep;
            if( result.objWithSingleMfgRep.length > 0  ) {
                evaluatedObject.objWithSingleMfgRep = result.objWithSingleMfgRep;
                evaluatedObject.assignableMfgRef = result.objWithSingleMfgRep;

                evaluatedObject.sourceObjects = result.objWithoutMfgRep;
            }
            if( result.objWithMultipleMfeRepInfo.length > 0 ) {
                evaluatedObject.hasMultipleMfgRep = true;
                evaluatedObject.sourceObjects = result.objWithoutMfgRep;
            }
            deferred.resolve( evaluatedObject );
        } );
    } else{ deferred.resolve( evaluatedObject ); }

    return deferred.promise;
}

/**
 * Performs set assignment scope operation
 * @param {String} contextKey contextKey
 * @param {Object} mbmContext mbmContext
 * @param {Array} sourceObjects array of source Objects
 * @param {Object} targetObject target object
 * @param {String} actionType specifies action scope
 * @returns {Promise} promise
 */
function setScope( contextKey, mbmContext, sourceObjects, targetObject, actionType ) {
    return _saveChanges( contextKey, mbmContext, sourceObjects, targetObject, actionType ).then( function( response ) {
        if( actionType === mbmConstants.SCOPE ) {
            const objToUpdate = mbmUtils.getValueToUpdate( true, mbmConstants.MBM_ENABLE_FOCUS );
            mbmUtils.updateValueToContext( mbmContext, objToUpdate );
        }
        return response;
    } );
}

/**
 * This method returns True if any one of the sourceObject has manufacturing representation
 * @param {Array} sourceObjects array of source Objects
 * @return {Boolean} true if sourceObject has manufacturing representaions or returns false
 */
function hasMfgRep( sourceObjects ) {
    for( let i = 0; i < sourceObjects.length; i++ ) {
        if( sourceObjects[ i ].props && sourceObjects[ i ].props.mbm0ManufacturingRepresentations ) {
            let mfgReps = sourceObjects[ i ].props.mbm0ManufacturingRepresentations.dbValues;
            if( mfgReps.length > 0 ) {
                return true;
            }
        }
    }
    return false;
}

/**
 * This method returns object and its related manufacturing Representations
 * @param {Array} sourceObjects array of source Objects
 * @returns {Promise} promise
 */
function getMfgRepInfo( sourceObjects ) {
    let deferred = AwPromiseService.instance.defer();
    loadAllMfgRepresentations( sourceObjects ).then( function() {
        let mfeReps = [];
        let withoutMfgRep = [];
        let withSingleMfgRep = [];
        sourceObjects.forEach( obj => {
            if( obj.props.mbm0ManufacturingRepresentations && obj.props.mbm0ManufacturingRepresentations.dbValues.length ) {
                let mfgReps = obj.props.mbm0ManufacturingRepresentations.dbValues;
                let mfgRepsObjs = [];
                if( appCtxSvc.ctx.preferences.MBMEnableModularMBOM[0] === 'true' &&
                    ( mfgReps.length > 0 &&
                    appCtxSvc.ctx.preferences.MBMUseEBOMAsIs[0] === 'true'  ||
                    mfgReps.length > 1 &&
                    appCtxSvc.ctx.preferences.MBMUseEBOMAsIs[0] !== 'true' ) ) {
                    for( let i = 0; i < mfgReps.length; i++ ) {
                        mfgRepsObjs.push( cdm.getObject( mfgReps[ i ] ) );
                    }
                    let repInfo = {
                        sourceObject: obj,
                        relatedMfgRep: mfgRepsObjs
                    };
                    mfeReps.push( repInfo );
                } else{
                    withSingleMfgRep.push( obj );
                    withSingleMfgRep.push( mfeVMOService.createViewModelObjectFromModelObject( cdm.getObject( mfgReps[ 0 ] ) ) );
                }
            } else {
                withoutMfgRep.push( obj );
            }
        } );
        deferred.resolve( { objWithMultipleMfeRepInfo: mfeReps, objWithoutMfgRep: withoutMfgRep, objWithSingleMfgRep: withSingleMfgRep } );
    } );
    return deferred.promise;
}

/**
 * This method loads related manufacturing Representations object
 * @param {Array} sourceObjects array of source Objects
 * @returns {Promise} promise
 */
function loadAllMfgRepresentations( sourceObjects ) {
    let deferred = AwPromiseService.instance.defer();
    let allRelatedMfgReps = [];
    sourceObjects.forEach( obj => {
        if( obj.props.mbm0ManufacturingRepresentations ) {
            let mfgReps = obj.props.mbm0ManufacturingRepresentations.dbValues;
            if( mfgReps.length ) {
                allRelatedMfgReps.push( ...mfgReps );
            }
        }
    } );
    if( allRelatedMfgReps.length ) {
        return dmSvc.loadObjects( allRelatedMfgReps ).then( function() {
            deferred.resolve();
        } );
    }
    return deferred.promise;
}

/**
 * calls save operation
 * @param {String} contextKey contextKey
 * @param {Object} mbmContext mbmContext
 * @param {Array} sourceObjects array of source Objects
 * @param {Object} targetObject target object
 * @param {String} actionType specifies action Move or Add
 * @param {Object} addElementInput ElementInput object
 * @param {Object} mfgReps mfgReps
 * @param {Boolean} asyncMode  boolean value true or false for calling async savedata3
 * @param {Object} taskBarContext taskBarContext
 * @returns {Promise} promise
 */
function _saveChanges( contextKey, mbmContext, sourceObjects, targetObject, actionType, addElementInput, mfgReps, asyncMode, taskBarContext ) {
    if( !addElementInput ) {
        addElementInput = {};
    }
    let objToUpdate = mbmUtils.getValueToUpdate( true, mbmConstants.MBM_MODIFICATION_PROGRESS );
    mbmUtils.updateValueToContext( mbmContext, objToUpdate );

    addElementInput.parent = targetObject;
    var context = appCtxSvc.ctx[ mbmConstants.MBOM_CONTEXT ];
    context.addElementInput = addElementInput;
    aceContextStateMgmtService.updateActiveContext( mbmConstants.MBOM_CONTEXT );
    aceAddElementService.processAddElementInput();
    let sortPropertyName;
    let sortOrder;
    let currContext = appCtxSvc.getCtx( contextKey );
    if( currContext && currContext.hasOwnProperty( 'sortCriteria' ) && currContext.sortCriteria.length > 0 ) {
        sortPropertyName = currContext.sortCriteria[ 0 ].fieldName;
        sortOrder = currContext.sortCriteria[ 0 ].sortDirection;
    } else {
        sortPropertyName = '';
        sortOrder = '';
    }
    return mbmSaveService.saveChanges( mbmContext, actionType, sourceObjects, targetObject, mbmConstants.EBOM_CONTEXT, mbmConstants.MBOM_CONTEXT, [ 'false' ], [ sortPropertyName ], [ sortOrder ], mfgReps,
        asyncMode, taskBarContext ).then( function( result ) {
        if( !asyncMode ) {
            if( result.serviceData.hasOwnProperty( 'partialErrors' ) && result.serviceData.partialErrors.length > 0 && result.newElements.length === 0 ) {
                objToUpdate = mbmUtils.getValueToUpdate( false, mbmConstants.MBM_MODIFICATION_PROGRESS );
                mbmUtils.updateValueToContext( mbmContext, objToUpdate );

                var err = messagingService.getSOAErrorMessage( result.serviceData );
                localeService.getTextPromise( 'mbmMessages' ).then( function( localizedText ) {
                    let buttonArray = [];
                    buttonArray.push( mfgNotificationUtils.createButton( localizedText.mbmClose, function( callBack ) {
                        callBack.close();
                    } ) );
                    messagingService.showError( err, null, null, buttonArray );
                    return {
                        hasPartialError:true,
                        asyncMode:asyncMode
                    };
                } );
            } else if( actionType !== mbmConstants.SCOPE && actionType !== mbmConstants.MBM_REMOVE_SCOPE ) {
                if( result.removedObjects && result.removedObjects.length > 0 ) {
                    eventBus.publish( 'cdm.deleted', {
                        deletedObjectUids: result.removedObjects
                    } );
                }
                let addElementEventData = _getAddElementData( currContext, false, 'mbomContext', result.childElements, result.newElements );

                let partsfailed;
                let mfgRepsLength;
                if( mfgReps && mfgReps.assignableMfgRef ) {
                    mfgRepsLength = mfgReps.assignableMfgRef ? mfgReps.assignableMfgRef.length / 2 : 0;
                }
                let sourceObjLength = sourceObjects.length +  mfgRepsLength;
                if( result.serviceData.hasOwnProperty( 'partialErrors' ) && result.serviceData.partialErrors.length > 0 && result.newElements.length === 0 ) {
                    if( sourceObjLength !== result.newElements.length ) {
                        let msg = '';
                        localeService.getTextPromise( 'mbmMessages' ).then(
                            function( localizedText ) {
                                partsfailed = sourceObjects.length - result.newElements.length;
                                let buttonArray = [];
                                buttonArray.push( mfgNotificationUtils.createButton( localizedText.mbmClose, function( callBack ) {
                                    callBack.close();
                                } ) );
                                if( actionType === mbmConstants.ADD ) {
                                    msg = msg.concat( localizedText.mbmpartialElementAddSuccessful.replace( '{0}', partsfailed ) );
                                    msg = msg.replace( '{1}', sourceObjects.length );
                                    messagingService.showError( msg, null, null, buttonArray );
                                } else if( actionType === mbmConstants.MOVE ) {
                                    msg = msg.concat( localizedText.mbmpartialElementMoveSuccessful.replace( '{0}', partsfailed ) );
                                    msg = msg.replace( '{1}', sourceObjects.length );
                                    messagingService.showError( msg, null, null, buttonArray );
                                }
                            } );
                    }
                }
                let saveSuccessEventData = {
                    actionType: actionType,
                    source: result.source,
                    target: result.target,
                    removedObjects: result.removedObjects,
                    addedObjects:addElementEventData,
                    partsFailed:partsfailed,
                    saveEvents: result.saveEvents
                };

                objToUpdate = mbmUtils.getValueToUpdate( false, mbmConstants.MBM_MODIFICATION_PROGRESS );
                mbmUtils.updateValueToContext( mbmContext, objToUpdate );
                return saveSuccessEventData;
            }
        } else {
            return{};
        }
    } );
}

/**
 * Get event data for addElement.elementsAdded event
 * @param {Bool} reloadContent reload Content flag
 * @param {String} contextKey context key of the view
 * @param {Array} childOccurrencesUids children uids
 * @param {Array} newElements newly created elements
 * @return {Object} event data
 */
let _getAddElementData = function( currContext, reloadContent, contextKey, childOccurrencesUids, newElements ) {
    let objectsToSelect = [];
    let childOccurrences = [];
    for( let i = 0; i <= newElements.length - 1; i++ ) {
        objectsToSelect.push( { uid: newElements[ i ] } );
    }
    for( let i = 0; i <= childOccurrencesUids.length - 1; i++ ) {
        childOccurrences.push( _getChildOccurrence( childOccurrencesUids[ i ] ) );
    }

    let addElementResponse = {
        reloadContent: reloadContent,
        selectedNewElementInfo: {
            newElements: objectsToSelect,
            pagedOccurrencesInfo: {
                childOccurrences: childOccurrences
            }
        },
        newElementInfos: [],
        ServiceData: {
            updated: {}
        }
    };

    return {
        objectsToSelect: objectsToSelect,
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
    let occInfo = id.split( '##' );
    return {
        occurrenceId: occInfo[ 0 ],
        type: occInfo[ 1 ],
        numberOfChildren: occInfo[ 3 ]
    };
};

/**
 * handler for drag and drop in the MBOM
 * @param {String} contextKey contextKey
 *@param {Object} mbmContext mbmContext
 * @param {Object} sourceObjects source Object
.* @param {Object} targetObject target Object
.* @param {String} actionType action performed on the UI
.* @param {Object} taskBarContext taskBarContext Object
 */
function moveWithinMbom( contextKey, mbmContext, sourceObjects, targetObject, actionType, taskBarContext ) {
    var addElementInput = {};
    addElementInput.addObjectIntent = 'DragAndDropIntent';
    let updatedSourceObjects = [];
    for( let i = 0; i < sourceObjects.length; i++ ) {
        if( sourceObjects[ i ].props.awb0Parent.dbValues[ 0 ] === targetObject.uid ) {
            sourceObjects[ i ].isGreyedOutElement = sourceObjects[ i ].isCutElementGreyedout;
            if( !sourceObjects[ i ].isGreyedOutElement ) {
                delete sourceObjects[ i ].isGreyedOutElement;
            }
            delete sourceObjects[ i ].isCutElementGreyedout;
        } else {
            updatedSourceObjects.push( sourceObjects[ i ] );
        }
    }
    if( updatedSourceObjects.length > 0 ) {
        return _saveChanges( contextKey, mbmContext, updatedSourceObjects, targetObject, actionType, addElementInput, null, false, taskBarContext ).then( function( response ) {
            if( response && !response.asyncMode && response.addedObjects ) {
                fireElementAddEventOnAssignedForMultipleOccurrences( response,  targetObject );
            }
            updatedSourceObjects.forEach( ( node ) => {
                node.isGreyedOutElement = node.isCutElementGreyedout;
                delete node.isCutElementGreyedout;
            } );
            eventBus.publish( 'mbm.saveSuccessEvent', { contextData: response } );
            return response;
        } );
    }
    eventBus.publish( 'mbm.refreshClientTable', { contextKey: contextKey } );
    return {};
}
/**
 * handler for drag and drop in the MBOM
 * @param {String} contextKey contextKey
 * @param {Object} mbmContext mbmContext
 * @param {Object} sourceObjects source Object
.* @param {Object} targetObject target Object
.* @param {String} actionType action performed on the UI
.* @param {Object} taskBarContext taskBarContext Object
 * @returns {Promise} Promise;
 */
function moveMbomParts( contextKey, mbmContext, sourceObjects, targetObject, actionType, taskBarContext ) {
    removeTopAndShowErrorMsg( sourceObjects ).then( function() {
        let parentChildSectionInfo = removeChildifParentChildSelected( sourceObjects );
        if( parentChildSectionInfo.isParentSelected && sourceObjects.length > 0 ) {
            let buttonArray = [];
            if( parentChildSectionInfo.parentSelectedCount === 1 ) {
                let msg = '';
                return localeService.getTextPromise( 'mbmMessages' ).then(
                    function( localizedText ) {
                        msg = msg.concat( localizedText.mbmParentChildSelectedToMove.replace( '{0}', TypeDisplayNameService.instance.getDisplayName( parentChildSectionInfo.child ) ) );
                        msg = msg.replace( '{1}', TypeDisplayNameService.instance.getDisplayName( parentChildSectionInfo.parent ) );
                        mfgNotificationUtils.displayConfirmationMessage( msg, localizedText.mbmMove, localizedText.mbmCancel ).then( function() {
                            return moveWithinMbom( contextKey, mbmContext, sourceObjects, targetObject, actionType, taskBarContext );
                        }, () => {
                            for( let i = 0; i < sourceObjects.length; i++ ) {
                                if( sourceObjects[ i ].isGreyedOutElement ) {
                                    delete sourceObjects[ i ].isGreyedOutElement;

                                    delete sourceObjects[ i ].isCutElementGreyedout;
                                }
                            }
                            eventBus.publish( 'mbm.saveSuccessEvent', { contextData: null } );
                        } );
                    } );
            }
            let msg = '';
            return localeService.getTextPromise( 'mbmMessages' ).then(
                function( localizedText ) {
                    msg = localizedText.mbmMultipleParentChildSelectedToMove;
                    mfgNotificationUtils.displayConfirmationMessage( msg, localizedText.mbmMove, localizedText.mbmCancel ).then( function() {
                        return moveWithinMbom( contextKey, mbmContext, sourceObjects, targetObject, actionType, taskBarContext );
                    } );
                } );
        }
        return moveWithinMbom( contextKey, mbmContext, sourceObjects, targetObject, actionType, taskBarContext );
    } );
}

/**
 * this method is used to check if child and parenet is present in input object.
 * if child and parent are in input then child will be removed from the input
 *
 * @param {Object} sourceObjects source Object
 * @returns {boolean} returns true if source objects has prenet and child
 */
const removeChildifParentChildSelected = function( sourceObjects ) {
    let isParentSelected = false;
    let parenetSelectionInSourceSelection = 0;
    let parentChildSelectionInfo = {};
    for( let i = 0; i < sourceObjects.length; i++ ) {
        let parent = cdm.getObject( sourceObjects[ i ].props.awb0Parent.dbValues[ 0 ] );
        do {
            for( let j = 0; j < sourceObjects.length; j++ ) {
                if( sourceObjects[ j ].uid === parent.uid ) {
                    isParentSelected = true;
                    if( parenetSelectionInSourceSelection < 1 ) {
                        parentChildSelectionInfo.parent = parent;
                        parentChildSelectionInfo.child = sourceObjects[ i ];
                        //Since aprent child both are selected, child will not move along and reset cut status for child
                        //start --resetcut status
                        sourceObjects[ i ].isGreyedOutElement = sourceObjects[ i ].isCutElementGreyedout;
                        if( !sourceObjects[ i ].isGreyedOutElement ) {
                            delete sourceObjects[ i ].isGreyedOutElement;
                        }
                        delete sourceObjects[ i ].isCutElementGreyedout;
                        //end--reset cut status
                    }
                    parenetSelectionInSourceSelection++;
                    sourceObjects.splice( i--, 1 );
                }
            }
            parent = isParentSelected ? null : cdm.getObject( parent.props.awb0Parent.dbValues[ 0 ] );
        } while( parent !== null );
    }
    parentChildSelectionInfo.isParentSelected = isParentSelected;
    parentChildSelectionInfo.parentSelectedCount = parenetSelectionInSourceSelection;
    return parentChildSelectionInfo;
};

/**
 *
 * @param {Object} sourceObjects objects
 * @returns {Promise} Promise
 */
let removeTopAndShowErrorMsg = function( sourceObjects ) {
    let deferred = AwPromiseService.instance.defer();
    let isRootPresent = false;
    for( let i = 0; i < sourceObjects.length; i++ ) {
        if( sourceObjects[ i ].props.awb0Parent.dbValues[ 0 ] === null ) {
            isRootPresent = true;
            if( sourceObjects.length === 1 ) {
                localeService.getTextPromise( 'mbmMessages' ).then(
                    function( localizedText ) {
                        let buttonArray = [];
                        buttonArray.push( mfgNotificationUtils.createButton( localizedText.mbmClose, function( callBack ) {
                            callBack.close();
                        } ) );
                        let msg = '';
                        msg = localizedText.mbmRootSelectedToMove;
                        messagingService.showError( msg, null, null, buttonArray );
                        deferred.reject();
                    } );
            } else {
                let rootNode = sourceObjects.splice( i, 1 );
                let msg = '';
                localeService.getTextPromise( 'mbmMessages' ).then(
                    function( localizedText ) {
                        msg = msg.concat( localizedText.mbmMultipleSelectionWithRootToMove.replace( '{0}', TypeDisplayNameService.instance.getDisplayName( rootNode[ 0 ] ) ) );
                        mfgNotificationUtils.displayConfirmationMessage( msg, localizedText.mbmMoveTheRest, localizedText.mbmCancel ).then( function() {
                            deferred.resolve();
                        } );
                    } );
            }
        }
    }
    if( !isRootPresent ) {
        deferred.resolve();
    }
    return deferred.promise;
};

/**
 * This method is used to fire element add event on assignment, mfgRep assignment and drag-drop in mbom
 *
 * @param {Object} results objects
 * @param {Object} selectedObject objects
 */
function fireElementAddEventOnAssignedForMultipleOccurrences( results, selectedObject ) {
    let newElements = [];
    results.addedObjects.objectsToSelect.forEach( ( obj ) => newElements.push( obj.uid ) );

    dataMgmtService.loadObjects( newElements ).then( function() {
        let selectedObjectData;
        newElements.forEach( ( uid )=>{
            let assignedObjets = cdm.getObject( uid );
            let parent = cdm.getObject( assignedObjets.props.awb0Parent.dbValues[ 0 ] );
            let eventInfo = results.saveEvents.filter( ( item ) => {
                if( item.eventType === 'addedToRelation' && item.eventObjectUid === parent.uid ) {
                    return item;
                }
            } );
            let addElementResponse = JSON.parse( JSON.stringify( results.addedObjects.addElementResponse ) );
            addElementResponse.selectedNewElementInfo.newElements = results.addedObjects.addElementResponse.selectedNewElementInfo.newElements.filter( ( item )=> item.uid === uid );
            addElementResponse.selectedNewElementInfo.pagedOccurrencesInfo.childOccurrences = [];
            eventInfo[0].eventData.forEach( ( occ, i ) => {
                addElementResponse.selectedNewElementInfo.pagedOccurrencesInfo.childOccurrences.push( _getChildOccurrence( eventInfo[0].eventData[ i ] ) );
            } );
            let eventToFire = {
                objectsToSelect: uid,
                addElementResponse: addElementResponse,
                viewToReact: results.addedObjects.viewToReact,
                updatedParentElement: parent };

            if( parent.uid !== selectedObject.uid ) {
                eventBus.publish( 'addElement.elementsAdded', eventToFire );
            } else{
                selectedObjectData = eventToFire;
            }
        } );
        if( selectedObjectData ) {
            eventBus.publish( 'addElement.elementsAdded', selectedObjectData );
        }
    } );
}

export default {
    evaluateAssignFromEbomToMbom,
    assignFromEbomToMbom,
    moveMbomParts,
    setScope,
    _saveChanges,
    fireElementAddEventOnAssignedForMultipleOccurrences
};
