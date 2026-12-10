// @<COPYRIGHT>@
// ==================================================
// Copyright 2022.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

/* global
 */

/**
 * @module js/mbmPackUnpackService
 */

import saveInputWriterService from 'js/saveInputWriterService';
import epSaveService from 'js/epSaveService';
import { constants as mbmConstants } from 'js/mbmConstants';
import appCtxService from 'js/appCtxService';
import mbmSaveUtils from 'js/mbmSaveUtils';
import { constants as epSaveConstants } from 'js/epSaveConstants';
import messagingService from 'js/messagingService';
import mbmUtils from 'js/mbmUtils';
import eventBus from 'js/eventBus';
import cdm from 'soa/kernel/clientDataModel';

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
                let parentModelObject = cdm.getObject( ids[0] );
                objInfo.parentInfo = {
                    displayName: parentModelObject.props.object_string.uiValues[0],
                    occurrenceId: parentModelObject.uid,
                    stableId: stableId
                };
                let childrenInfo = [];
                event.eventData.forEach( id => {
                    const ids = id.split( '##' );
                    const stableId = ids[1].replace( /\//g, ':' );
                    let childModelObject = cdm.getObject( ids[0] );
                    childrenInfo.push( {
                        displayName: childModelObject.props.object_string.uiValues[0],
                        occurrenceId: childModelObject.uid,
                        stableId: stableId,
                        numberOfChildren: childModelObject.props.awb0NumberOfChildren.dbValues[0]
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
 * Returns save soa input
 * @param {Array} sourceObjects source Objects
 * @param {String} packMode pack Mode
 * @param {Object} mbmContext mbmContext
 * @returns {Object} Object
 */
function getSaveInput( sourceObjects, packMode, mbmContext ) {
    const saveInputWriter = saveInputWriterService.get();
    let sortPropertyName = getSortPropertyNames();
    let sortOrder = getSortOrder();
    let sourceObjectsIds = [];
    sourceObjects.forEach( ( obj ) => sourceObjectsIds.push( obj.uid ) );
    let objectsToModifyEntry = {
        PackUnpackSimilarElements: {
            nameToValuesMap: {
                [`${packMode}`]: sourceObjectsIds,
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
        mbmContext.selectedScope.ebomContext.forEach( ( obj ) => ebomScope.push( obj.uid ) );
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
 * Performs pack/unPack below operation
 * @param {String} contextKey contextKey
 * @param {Object} mbmContext mbmContext
   @param {Array} selectedObjects selected Objects
 * @param {String} packMode pack Mode
 * @returns {Object} Object
 */
function packUnPackBelowElements( contextKey, mbmContext, selectedObjects, packMode ) {
    let objToUpdate = mbmUtils.getValueToUpdate( true, mbmConstants.MBM_MODIFICATION_PROGRESS );
    mbmUtils.updateValueToContext( mbmContext, objToUpdate );
    let sourceObjects = selectedObjects[contextKey];
    let saveInput = getSaveInput( sourceObjects, packMode, mbmContext );
    return epSaveService.performSaveChangesCall( saveInput ).then( function( response ) {
        let parentChildrenInfos = getParentChildInfo( response );
        let source = mbmSaveUtils.getSource( response );
        let target = mbmSaveUtils.getTarget( response );
        let removedObjects = mbmSaveUtils.getRemovedElements( response );

        if ( removedObjects && removedObjects.length > 0 ) {
            eventBus.publish( 'cdm.deleted', {
                deletedObjectUids: removedObjects
            } );
        }

        let saveSuccessEventData = {
            source: source,
            target: target,
            removedObjects: removedObjects,
            parentChildrenInfos: parentChildrenInfos
        };

        objToUpdate = mbmUtils.getValueToUpdate( false, mbmConstants.MBM_MODIFICATION_PROGRESS );
        mbmUtils.updateValueToContext( mbmContext, objToUpdate );
        return saveSuccessEventData;
    }, function( error ) {
        let objToUpdate = mbmUtils.getValueToUpdate( false, mbmConstants.MBM_MODIFICATION_PROGRESS );
        mbmUtils.updateValueToContext( mbmContext, objToUpdate );
        var err = messagingService.getSOAErrorMessage( error );
        messagingService.showError( err );
        return err;
    } );
}

export default {
    packUnPackBelowElements,
    getParentChildInfo,
    getSortPropertyNames,
    getSortOrder
};


