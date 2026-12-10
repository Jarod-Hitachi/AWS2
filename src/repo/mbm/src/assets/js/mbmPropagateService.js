// Copyright (c) 2022 Siemens

/**
 * @module js/mbmPropagateService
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
import { constants as mbmConstants } from 'js/mbmConstants';
import cdm from 'soa/kernel/clientDataModel';
import localeService from 'js/localeService';
import mfgNotificationUtils from 'js/mfgNotificationUtils';
import mbmUtils from './mbmUtils';

/**
 * this method will take input as array of sourceObjects
 * and calls SOA
 *  @param {Object} mbmContext mbmContext
 * @param {Array} sourceObjects array of source objects *
 * @return {Object} Processed soa response or throws error
 */
function propagateChanges( mbmContext, sourceObjects ) {
    let saveInputWriter = saveInputWriterService.get();
    let sortPropertyName = getSortPropertyNames();
    let sortOrder = getSortOrder();

    let objectsToModifyEntry = getPropagatePropertiesObject( sourceObjects, sortPropertyName, sortOrder );
    saveInputWriter.addEntryToSection( epSaveConstants.OBJECTS_TO_MODIFY, objectsToModifyEntry );

    let sessionEntry = getEntryToSession( mbmContext );
    saveInputWriter.addEntryToSection( epSaveConstants.SESSION, sessionEntry );

    let soaInput = saveInputWriterService.getSaveInput( saveInputWriter );
    let objToUpdate = mbmUtils.getValueToUpdate( true, mbmConstants.MBM_MODIFICATION_PROGRESS );
    mbmUtils.updateValueToContext( mbmContext, objToUpdate );
    eventBus.publish( 'ace.activateWindow', { key: mbmConstants.MBOM_CONTEXT } );

    return epSaveService.performSaveChangesCall( soaInput ).then( function( response ) {
        if( response.ServiceData.hasOwnProperty( 'partialErrors' ) && response.ServiceData.partialErrors.length > 0 ) {
            let objToUpdate = mbmUtils.getValueToUpdate( false, mbmConstants.MBM_MODIFICATION_PROGRESS );
            mbmUtils.updateValueToContext( mbmContext, objToUpdate );
            var err = messagingService.getSOAErrorMessage( response.ServiceData );
            localeService.getTextPromise( 'mbmMessages' ).then( function( localizedText ) {
                messagingService.showError( err, null, null, getCloseButton( localizedText.mbmClose ) );
            } );
        }

        let removedObjects = mbmSaveUtils.getRemovedElements( response );
        let source = mbmSaveUtils.getSource( response );
        let target = mbmSaveUtils.getTarget( response );

        let visibleVMO = getVisibleAndExpandedVMO( response );
        if( visibleVMO.length > 0 ) {
            visibleVMO.forEach( node => {
                eventBus.publish( 'addElement.elementsAdded', _getAddElementData( false, 'mbomContext', node.newElements, node.newElements, cdm.getObject( node.parent ) ) );
            } );
        }

        if( removedObjects.length > 0 ) {
            aceContextStateMgmtService.updateActiveContext( 'mbomContext' );
            eventBus.publish( 'cdm.deleted', {
                deletedObjectUids: removedObjects
            } );

            //Deselect removed elements from selection model
            eventBus.publish( 'aceElementsDeSelectedEvent', {
                elementsToDeselect: removedObjects
            } );
        }

        let newElementsParentChildInfo = mbmSaveUtils.getNewElementsParentChildInfo( response );
        if( newElementsParentChildInfo.length > 0 ) {
            newElementsParentChildInfo.forEach( obj => {
                eventBus.publish( 'addElement.elementsAdded', _getAddElementData( false, 'mbomContext', obj.childOccurrencesUids, [ obj.newElement ], cdm.getObject( obj.parent ) ) );
            } );
        }

        let saveSuccessEventEventData = {
            actionType: mbmConstants.PROPAGATE,
            removedObjects: removedObjects,
            source: source,
            target: target
        };
        objToUpdate = mbmUtils.getValueToUpdate( false, mbmConstants.MBM_MODIFICATION_PROGRESS );
        mbmUtils.updateValueToContext( mbmContext, objToUpdate );
        eventBus.publish( 'mbm.saveSuccessEvent', { contextData: saveSuccessEventEventData } );
        return saveSuccessEventEventData;
    }, function( error ) {
        objToUpdate = mbmUtils.getValueToUpdate( false, mbmConstants.MBM_MODIFICATION_PROGRESS );
        mbmUtils.updateValueToContext( mbmContext, objToUpdate );
        var err = messagingService.getSOAErrorMessage( error );
        localeService.getTextPromise( 'mbmMessages' ).then( function( localizedText ) {
            messagingService.showError( err, null, null, getCloseButton( localizedText.mbmClose ) );
        } );
        return err;
    } );
}

/**
 * Get array of objects with parent and its child info
 * @param {Object} response soa response
 * @return {Array} returns array of objects with parent and its child info
 */
function getVisibleAndExpandedVMO( response ) {
    let parentChilds = [];
    let visibleVMO = [];
    if( response && response.saveEvents ) {
        response.saveEvents.forEach( event => {
            if( event.eventType === 'addedToRelation' ) {
                let parentChildInfo = {};
                parentChildInfo.parent = event.eventObjectUid;
                parentChildInfo.newElements = event.eventData;
                parentChilds.push( parentChildInfo );
            }
        } );
    }

    if( parentChilds.length > 0 ) {
        var context = _.get( appCtxService.ctx, 'mbomContext' );
        var vmCollection = context.vmc;

        parentChilds.forEach( function( parentChildInfo ) {
            vmCollection.loadedVMObjects.forEach( function( vmo, vmoIndex ) {
                if( vmo.uid === parentChildInfo.parent ) {
                    let parentVMO = vmCollection.getViewModelObject( vmoIndex );
                    if( parentVMO && parentVMO.isExpanded ) {
                        visibleVMO.push( parentChildInfo );
                    }
                }
            } );
        } );
    }
    return visibleVMO;
}

/**
 * Get data for Property Name
 * @return {Array} sort Property Name
 */
function getSortPropertyNames() {
    if( appCtxService.ctx.mbomContext.sortCriteria && appCtxService.ctx.mbomContext.sortCriteria.length > 0 ) {
        return [ appCtxService.ctx.mbomContext.sortCriteria[ 0 ].fieldName ];
    }
    return [ '' ];
}

/**
 * Get data for sort order
 * @return {Array} sort order
 */
function getSortOrder() {
    if( appCtxService.ctx.mbomContext.sortCriteria && appCtxService.ctx.mbomContext.sortCriteria.length > 0 ) {
        return [ appCtxService.ctx.mbomContext.sortCriteria[ 0 ].sortDirection ];
    }
    return [ '' ];
}

/**
 * Get event data for addElement.elementsAdded event
 * @param {Bool} reloadContent reload Content flag
 * @param {String} contextKey context key of the view
 * @param {Array} childOccurrencesUids children uids
 * @param {Array} newElements newly created elements
 * @param {Object} newElementsParent newElementsParent
 * @return {Object} event data
 */
function _getAddElementData( reloadContent, contextKey, childOccurrencesUids, newElements, newElementsParent ) {
    let objectsToSelect = [];
    let childOccurrences = [];
    let addElementInput = {};
    addElementInput.parent = newElementsParent;
    for( let i = 0; i <= newElements.length - 1; i++ ) {
        objectsToSelect.push( cdm.getObject( newElements[ i ] ) );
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
        addElementInput: addElementInput,
        viewToReact: contextKey
    };
}

/**
 * Get children Occurrences
 * @param {String} contextKey context key of the view
 *@return {Object} children Occurrences
 */
function _getChildOccurrence( id ) {
    return {
        occurrenceId: id,
        occurrence: cdm.getObject( id )
    };
}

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
 * return session section object
 * @return {Object} session entry object
 */
function getEntryToSession( mbmContext ) {
    const pci = mbmUtils.getContextValue( mbmContext, mbmConstants.MBM_PRODUCT_CONTEXT_INFO );
    let sourcePci = pci[ mbmConstants.EBOM_CONTEXT ].uid;
    let targetPci = pci[ mbmConstants.MBOM_CONTEXT ].uid;

    const topElement = mbmUtils.getContextValue( mbmContext, mbmConstants.MBM_TOP_ELEMENT );
    let sourceScope = topElement[ mbmConstants.EBOM_CONTEXT ].uid;
    let targetScope = topElement[ mbmConstants.MBOM_CONTEXT ].uid;

    return mbmSaveUtils.getEntryForSessionSection( [ 'false' ], [ sourcePci ], [ targetPci ], [ sourceScope ], [ targetScope ] );
}

/**
 * create MbmPropagateProperties object.
 * @param {Array} sourceObjectsIds sourceObjectsIds
 * @param {Array} sortPropertyName sortPropertyName
 * @param {Object} sortOrder sortOrder
 * @return {Object} MbmPropagateProperties object.
 */
function getPropagatePropertiesObject( sourceObjectsIds, sortPropertyName, sortOrder ) {
    return {
        MbmPropagateProperties: {
            nameToValuesMap: {
                sourceObjects: sourceObjectsIds,
                SortPropertyName: sortPropertyName,
                SortOrder: sortOrder
            }
        }
    };
}

export default {
    propagateChanges
};
