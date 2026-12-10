// Copyright (c) 2022 Siemens

/**
 * @module js/mbmSaveEffectivityService
 */
import appCtxService from 'js/appCtxService';
import cdm from 'soa/kernel/clientDataModel';
import epSaveService from 'js/epSaveService';
import eventBus from 'js/eventBus';
import localeService from 'js/localeService';
import messagingService from 'js/messagingService';
import mfgNotificationUtils from 'js/mfgNotificationUtils';
import saveInputWriterService from 'js/saveInputWriterService';
import epEffectivityContainer from 'js/epEffectivityContainer';
import { constants as epEffectivityConstants } from 'js/epEffectivityConstants';
import occmgmtBackingObjectProviderSvc from 'js/aceBackingObjectProviderService';
import mbmSaveUtils from 'js/mbmSaveUtils';
import { constants as epSaveConstants } from 'js/epSaveConstants';
import { constants as mbmConstants } from 'js/mbmConstants';
import mbmValidateEffectivityService from 'js/mbmValidateEffectivityService';
import _ from 'lodash';

const instrMessagePath = 'InstructionsEffectivityMessages';

/**
  *saves edited effectivity.
  * @param {Object} effectivityData effectivity information
  * @param {event} event event id
  */
function saveEffectivity( data, event ) {
    let validateEffectivityData = data.effectivityData.validateEffectivityData;
    const rowObjectToEffectivityArray = epEffectivityContainer.getUpdatedEffectivityData();
    const currentEndItem = epEffectivityContainer.getEndItem();
    const saveInputWriter = saveInputWriterService.get();
    let relatedObjects = [];
    const currentEndItemObj = cdm.getObject( currentEndItem );
    let currentContextObjects = [];
    let promiseAraay = [];
    _.forEach( rowObjectToEffectivityArray, function( rowData ) {
        if( rowData.isDirty ) {
            promiseAraay.push( occmgmtBackingObjectProviderSvc.getBackingObjects( [ rowData.object ] ).then( function( response ) {
                let bomlineObject = response[ 0 ];
                currentContextObjects.push( rowData.object );
                let occurrenceEffectivityObj = {};
                if(  rowData.InheritedFrom && rowData.InheritedFrom.length > 0  ||  !rowData.effectivityObj  ) {
                    occurrenceEffectivityObj = getOccurrenceEffectivityObj( bomlineObject.uid, 'Create', '', rowData.effectivityString, currentEndItem );
                } else {
                    occurrenceEffectivityObj = getOccurrenceEffectivityObj( bomlineObject.uid, 'Edit', rowData.effectivityObj.uid, rowData.effectivityString, currentEndItem );
                }

                let objectsToModifyEntry = mbmSaveUtils.getEntryForOccEffectivity( occurrenceEffectivityObj );
                relatedObjects.push( rowData.object );
                relatedObjects.push( currentEndItemObj );
                relatedObjects.push( bomlineObject );
                if( rowData.effectivityObj && rowData.effectivityObj.uid ) {
                    relatedObjects.push( rowData.effectivityObj );
                }
                saveInputWriter.addEntryToSection( epSaveConstants.OBJECTS_TO_MODIFY, objectsToModifyEntry );
            } ) );
        }
    } );
    Promise.all( promiseAraay ).then( function() {
        let ebomPci = data.mbmContext.productContextInfo[mbmConstants.EBOM_CONTEXT].uid;
        let mbomPci = data.mbmContext.productContextInfo[mbmConstants.MBOM_CONTEXT].uid;
        let ebomScope = data.mbmContext.topElement[mbmConstants.EBOM_CONTEXT].uid;
        let mbomScope = data.mbmContext.topElement[mbmConstants.MBOM_CONTEXT].uid;

        let sessionEntry = mbmSaveUtils.getEntryForSessionSection( [ 'true' ], [ ebomPci ], [ mbomPci ], [ ebomScope ], [ mbomScope ] );
        if( !( validateEffectivityData.effectivityOnEbomMbomInstances && validateEffectivityData.effectivityOnEbomMbomInstances.isAllEbomMbomInstancesAligned ) ) {
            addAlignIDICToObjToModifySection( saveInputWriter, validateEffectivityData );
        }
        saveInputWriter.addEntryToSection( epSaveConstants.SESSION, sessionEntry );
        saveInputWriter.addRelatedObjects( relatedObjects );

        let saveInput = saveInputWriterService.getSaveInput( saveInputWriter );

        epSaveService.performSaveChangesCall( saveInput ).then( function( response ) {
            if( response.ServiceData && response.ServiceData.partialErrors ) {
                const err = messagingService.getSOAErrorMessage( response.ServiceData );
                messagingService.showError( err );
                return err;
            }
            let source = mbmSaveUtils.getSource( response );
            let target = mbmSaveUtils.getTarget( response );
            let saveSuccessEventEventData = {
                actionType: mbmConstants.ADD,
                source: source,
                target: target
            };
            let selectedObjects = data.mbmContext.selectedObjects.ebomContext;
            mbmValidateEffectivityService.updateValidateEffectivityDataAfterSave( selectedObjects, 'MbmEffectivityCoverage', data );
            eventBus.publish( 'mbm.saveSuccessEvent', { contextData:saveSuccessEventEventData } );
            if( event && event.eventType === 'ep.endItemSelectionChangeEvent' ) {
                eventBus.publish( event.eventType );
            }
            appCtxService.updatePartialCtx( epEffectivityConstants.EP_EFFECTIVITY_IS_DIRTY, false );
        } );
    } );
}

/**
  * updates saveInputWriter and adds input for AlignIDIC
  * @param {Object} saveInputWriter saveInputWriter
  * @param {Object} effectivityData effectivityData
  *
  */
function addAlignIDICToObjToModifySection( saveInputWriter, validateEffectivityData ) {
    let alignIDIC;
    if( !( appCtxService.ctx.preferences.MBMAutoAlignForDashRoll && appCtxService.ctx.preferences.MBMAutoAlignForDashRoll[ 0 ] === 'false' ) ) {
        alignIDIC = {
            AlignIDIC: {
                nameToValuesMap: {
                    sourceObjects: validateEffectivityData.effectivityOnEbomMbomInstances.ebomInstanceIds,
                    targetObjects: validateEffectivityData.effectivityOnEbomMbomInstances.mbomInstanceIds
                }
            }
        };
    }
    Object.assign( saveInputWriter.sections.ObjectsToModify.dataEntries[ 0 ].entry, alignIDIC );
}
/**
  * shows confirmation message to save or discard the chanegs/effectivity chanegs.
  * @param {event} event event
  */
function handleUnsavedEffectivity( effectivityData, event ) {
    const resource = localeService.getLoadedText( instrMessagePath );
    return mfgNotificationUtils.displayConfirmationMessage( resource.leaveConfirmation, resource.save, resource.discard ).then(
        function() {
            saveEffectivity( effectivityData, event );
        },
        function() {
            if( event && event.eventType === 'ep.endItemSelectionChangeEvent' ) {
                eventBus.publish( event.eventType );
            }
        } );
}

/**
  * returns effectivity Object
  * @param {String} bomlineObjectUid bomlineObjectUid
  * @param {String} actionType action type 'Create' or 'Edit'
  * @param {String} unitObjectID object id
  * @param {String} effectivityString effectivity on string
  * @param {String} currentEndItem enditem Uid
  * @param {event} event event id
  */
function getOccurrenceEffectivityObj( bomlineObjectUid, actionType, unitObjectID, effectivityString, currentEndItem ) {
    return {
        objectUID: [ bomlineObjectUid ],
        actionType: [ actionType ],
        unitObjectID: [ unitObjectID ],
        unit: [ effectivityString ],
        endItem: [ currentEndItem ],
        endItemRev: [ '' ]
    };
}

export default {
    saveEffectivity,
    handleUnsavedEffectivity
};

