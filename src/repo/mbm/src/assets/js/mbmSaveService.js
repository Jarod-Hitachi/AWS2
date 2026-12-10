// @<COPYRIGHT>@
// ==================================================
// Copyright 2020.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

/* global
 define
 */

/**
 * @module js/mbmSaveService
 */

import appCtxService from 'js/appCtxService';
import mbmSaveUtils from 'js/mbmSaveUtils';
import _ from 'lodash';
import epSaveService from 'js/epSaveService';
import saveInputWriterService from 'js/saveInputWriterService';
import messagingService from 'js/messagingService';
import { constants as epSaveConstants } from 'js/epSaveConstants';
import mbmUtils from 'js/mbmUtils';
import { constants as mbmConstants } from 'js/mbmConstants';
import acePartialSelectionService from 'js/acePartialSelectionService';
import appCtxSvc from 'js/appCtxService';
/**
 * performs save SOA call
 * @param {Object} mbmContext mbmContext
 * @param {String} option the operation to be performed ie. add, remove
 * @param {Array} sourceObjects array of source objects
 * @param {Object} targetObject target object
 * @param {String} sourceContextKey context key of source
 * @param {String} targetContextKey context key of target
 * @param {String} performCheck  performCheck flag
 * @param {Array} sortPropertyName array sort property names
 * @param {Array} sortOrder array of sort Order
 * @param {Object} mfgReps mfgReps
 * @return {Object} soa response
 * @param {Boolean} asyncMode boolean value true or false for calling savedata3 in background mode
 */
function saveChanges( mbmContext, option, sourceObjects, targetObject, sourceContextKey, targetContextKey, performCheck, sortPropertyName, sortOrder, mfgReps, asyncMode, taskBarContext ) {
    let saveInput = getSaveInput( mbmContext, option, sourceObjects, targetObject, sourceContextKey, targetContextKey, performCheck, sortPropertyName, sortOrder, mfgReps, asyncMode, taskBarContext );
    return epSaveService.performSaveChangesCall( saveInput ).then( function( response ) {
        return {
            newElements: mbmSaveUtils.getNewElements( response ),
            childElements: mbmSaveUtils.getChildren( response ),
            source: mbmSaveUtils.getSource( response ),
            target: mbmSaveUtils.getTarget( response ),
            removedObjects: mbmSaveUtils.getRemovedElements( response ),
            serviceData: response.ServiceData,
            saveEvents: response.saveEvents
        };
    }, function( error ) {
        let objToUpdate = mbmUtils.getValueToUpdate( false, mbmConstants.MBM_MODIFICATION_PROGRESS );
        mbmUtils.updateValueToContext( mbmContext, objToUpdate );
        var err = messagingService.getSOAErrorMessage( error );
        messagingService.showError( err );
        return err;
    } );
}
/**
 * Get save SOA input
 * @param {Object} mbmContext mbmContext
 * @param {String} option the operation to be performed ie. add, remove
 * @param {Array} sourceObjects array of source objects
 * @param {Object} targetObject target object
 * @param {String} sourceContextKey context key of source
 * @param {String} targetContextKey context key of target
 * @param {String} performCheck  performCheck flag
 * @param {Array} sortPropertyName array sort property names
 * @param {Array} sortOrder array of sort Order
 * @param {Object} mfgReps mfgReps
 * @return {Object} soa input
 * @param {Boolean} asyncMode boolean value true or false for calling savedata3 in background mode
 */
function getSaveInput( mbmContext, option, sourceObjects, targetObject, sourceContextKey, targetContextKey, performCheck, sortPropertyName, sortOrder, mfgReps, asyncMode, taskBarContext ) {
    let relatedObjects = [];
    let targetObjectIds = [];
    let sourceObjectIds = [];
    let packedPartsSelectedInGraphics = [];
    if( option === 'removeScope' || option === 'removeAllScopes' ) {
        _.forEach( sourceObjects, function( sourceObject ) {
            sourceObjectIds.push( sourceObject.uid );
            relatedObjects.push( sourceObject );
        } );
    }else{
        //code for packed line
        let partialSelectionInfoIds = [];
        let acePartialSelection = appCtxService.getCtx( sourceContextKey + '.acePartialSelection' );
        if ( option === 'Add' && acePartialSelection && acePartialSelection.partialSelectionInfo ) {
            for ( let key of acePartialSelection.partialSelectionInfo.keys() ) {
                sourceObjectIds.push( key );
                if ( !acePartialSelectionService.isHiddenNodePresentInPartialSelection( key, sourceContextKey ) ) {
                    packedPartsSelectedInGraphics.push( key );
                }
            }
            if( acePartialSelection ) {
                for ( let element of acePartialSelection.partialSelectionInfoCache ) {
                    partialSelectionInfoIds = partialSelectionInfoIds.concat( Array.from( element ) );
                }
            }
        }
        _.forEach( sourceObjects, function( sourceObject ) {
            const isSourceObjectIdAbsent = sourceObjectIds.findIndex( obj => obj === sourceObject.uid ) === -1;
            const isPartialSelectionInfoAbsent = partialSelectionInfoIds.findIndex( obj => obj === sourceObject.uid ) === -1;

            if ( isSourceObjectIdAbsent && acePartialSelection && acePartialSelection.partialSelectionInfo && acePartialSelection.partialSelectionInfo.size > 0 && isPartialSelectionInfoAbsent  ||
                ( !acePartialSelection || acePartialSelection.partialSelectionInfo.size === 0 ) ) {
                sourceObjectIds.push( sourceObject.uid );
            }
            if ( option !== 'Add' ) {
                relatedObjects.push( sourceObject );
            }
        } );
    }
    if( targetObject ) {
        targetObjectIds.push( targetObject.uid );
        relatedObjects.push( targetObject );
    }
    if ( mfgReps && mfgReps.assignableMfgRef ) {
        relatedObjects = relatedObjects.concat( mfgReps.assignableMfgRef );
    }
    let saveInputWriter = saveInputWriterService.get();
    const topElement = mbmUtils.getContextValue( mbmContext, mbmConstants.MBM_TOP_ELEMENT );
    let ebomScope;
    let mbomScope;
    if( topElement ) {
        ebomScope = topElement[sourceContextKey].uid;
        mbomScope = topElement[targetContextKey].uid;
    }
    let objectsToModifyEntry;
    if ( option === mbmConstants.ADD || option === mbmConstants.MOVE ) {
        //assigning mfg rep node or ebom ass as is according to the selected option
        if ( mfgReps && mfgReps.assignableMfgRef ) {
            let assignableMfgRef = [];
            if( appCtxSvc.ctx.preferences && appCtxSvc.ctx.preferences.MBMUseEBOMAsIs[0] === 'true'  ) {
                mfgReps.assignableMfgRef.forEach( element=>{
                    if( element.mfgSelectedOption === 'mbmMfgRepEbomOption' ) {
                        sourceObjectIds.push( element.uid );
                    }else{
                        assignableMfgRef.push( element );
                    }
                } );
                if( sourceObjectIds.length > 0 ) {
                    objectsToModifyEntry = mbmSaveUtils.getEntryForAdd( targetObjectIds, sourceObjectIds, sortPropertyName, sortOrder, option, [] );
                }if( assignableMfgRef.length > 0 ) {
                    objectsToModifyEntry = mbmSaveUtils.getEntryForAdd( targetObjectIds, sourceObjectIds, sortPropertyName, sortOrder, option, assignableMfgRef );
                }
            }else{
                objectsToModifyEntry = mbmSaveUtils.getEntryForAdd( targetObjectIds, sourceObjectIds, sortPropertyName, sortOrder, option, mfgReps.assignableMfgRef );
            }
        } else {
            objectsToModifyEntry = mbmSaveUtils.getEntryForAdd( targetObjectIds, sourceObjectIds, sortPropertyName, sortOrder, option, [], packedPartsSelectedInGraphics );
        }
        saveInputWriter.addEntryToSection( epSaveConstants.OBJECTS_TO_MODIFY, objectsToModifyEntry );
    } else if ( option === mbmConstants.SCOPE ) {
        objectsToModifyEntry = mbmSaveUtils.getEntryForScope( targetObjectIds, sourceObjectIds, mbmConstants.ADD );
        saveInputWriter.addEntryToSection( epSaveConstants.OBJECTS_TO_MODIFY, objectsToModifyEntry );
    } else if ( option === mbmConstants.UPDATE ) {
        objectsToModifyEntry = mbmSaveUtils.getEntryForUpdate( sourceObjectIds );
        saveInputWriter.addEntryToSection( epSaveConstants.OBJECTS_TO_MODIFY, objectsToModifyEntry );
    } else if ( option === mbmConstants.MBM_REMOVE_SCOPE ) {
        objectsToModifyEntry = mbmSaveUtils.getEntryForScope( targetObjectIds, sourceObjectIds, mbmConstants.REMOVE );
        saveInputWriter.addEntryToSection( epSaveConstants.OBJECTS_TO_MODIFY, objectsToModifyEntry );
    } else if( option === mbmConstants.MBM_CREATEPLANTINCORP ) {
        objectsToModifyEntry = mbmSaveUtils.getEntryForPlantIncorp( sourceObjectIds, mbmConstants.ADD );
        saveInputWriter.addEntryToSection( epSaveConstants.OBJECTS_TO_MODIFY, objectsToModifyEntry );
    } else if( option === mbmConstants.MBM_DELETE_PLANTINCORP ) {
        objectsToModifyEntry = mbmSaveUtils.getEntryForPlantIncorp( sourceObjectIds, mbmConstants.REMOVE );
        saveInputWriter.addEntryToSection( epSaveConstants.OBJECTS_TO_MODIFY, objectsToModifyEntry );
    }
    let sessionEntry = null;
    let ebomPci;
    let mbomPci;

    const pci = mbmUtils.getContextValue( mbmContext, mbmConstants.MBM_PRODUCT_CONTEXT_INFO );
    if( pci ) {
        ebomPci = pci[sourceContextKey].uid;
        mbomPci =  pci[targetContextKey].uid;
        sessionEntry = mbmSaveUtils.getEntryForSessionSection( performCheck, [ ebomPci ], [ mbomPci ], [ ebomScope ], [ mbomScope ] );
    } else if( option === mbmConstants.MBM_CREATEPLANTINCORP || option === mbmConstants.MBM_DELETE_PLANTINCORP ) {
        sessionEntry = {};
    }
    let mbmOnDemandCompareInfo = mbmUtils.getContextValue( taskBarContext, mbmConstants.MBM_ONDEMAND_COMPARE );
    let mbmFocusModeSelected = mbmUtils.getContextValue( mbmContext, mbmConstants.MBM_FOCUS_MODE );
    if ( sessionEntry && mbmOnDemandCompareInfo && mbmOnDemandCompareInfo.showAssignmentState && mbmOnDemandCompareInfo.OnDemandCompareSelected === false || appCtxService.ctx.preferences.MBMEnableBOMFiltering && appCtxService.ctx.preferences.MBMEnableBOMFiltering[0] === 'true' && ( typeof mbmFocusModeSelected === 'undefined' || mbmFocusModeSelected === false ) ) {
        mbmSaveUtils.addPerformCompareEntryToSession( sessionEntry, 'false' );
    }

    saveInputWriter.addEntryToSection( epSaveConstants.SESSION, sessionEntry );
    saveInputWriter.addRelatedObjects( relatedObjects );
    if ( asyncMode ) {
        saveInputWriter.addAsyncMode( asyncMode );
    }
    return saveInputWriterService.getSaveInput( saveInputWriter );
}

export default {
    saveChanges,
    getSaveInput
};
