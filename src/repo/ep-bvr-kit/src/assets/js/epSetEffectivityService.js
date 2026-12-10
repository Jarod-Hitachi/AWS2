// Copyright (c) 2022 Siemens

/**
 * Service for ep effectivity.
 *
 * @module js/epSetEffectivityService
 */
import appCtxService from 'js/appCtxService';
import eventBus from 'js/eventBus';
import epLoadService from 'js/epLoadService';
import epLoadInputHelper from 'js/epLoadInputHelper';
import { constants as epLoadConstants } from 'js/epLoadConstants';
import AwPromiseService from 'js/awPromiseService';
import mfeViewModelUtils from 'js/mfeViewModelUtils';
import occMgmtStateHandler from 'js/occurrenceManagementStateHandler';
import cdm from 'soa/kernel/clientDataModel';
import epReviseHelper from 'js/epReviseHelper';

/**
 * loads all unit effectivities of selected operation/process
 * @param {Object} selectedObject - selected object in ep editor
 * @returns {Promise} load promise
 */
export function loadEffectivities( selectedObject ) {
    let effectivityObjs = [];

    const effectivityInfoloadInputs = epLoadInputHelper.getLoadTypeInputs( epLoadConstants.EFFECTIVITY_INFO,
        selectedObject[ 0 ].uid );
    return epLoadService.loadObject( effectivityInfoloadInputs, false ).then( function( output ) {
        if( output.relatedObjectsMap && output.relatedObjectsMap[ selectedObject[ 0 ].uid ] ) {
            effectivityObjs = output.relatedObjectsMap[ selectedObject[ 0 ].uid ].additionalPropertiesMap2.Effectivity.map( ( effectivityObjUid ) => {
                return output.ServiceData.modelObjects[ effectivityObjUid ];
            } );
        }
        return {
            effectivityObjs: effectivityObjs,
            selectedObject: selectedObject
        };
    } );
}

/**
 * updates the dataProvider with updated effectivity list
 * @param {Array} effectivityObjs : effectivity objects list
 * @param {Array} removedEffectivityObjs - effectivity objects
 * @param {Object} dataProvider dataProvider
 */
export function updateEffectivityList( effectivityObjs, removedEffectivityObjs, dataProvider ) {
    const index = effectivityObjs.findIndex( effObj => effObj.uid === removedEffectivityObjs[ 0 ].uid );
    if( index >= 0 ) {
        effectivityObjs.splice( index, 1 );
        dataProvider.update( effectivityObjs, effectivityObjs.length );
    }
}

/**
 *
 * @param {Object} occContext : occ ontext
 * @param {ObjectArray} objectArray : sleected objects
 * @param {Object} pci : ctx pci
 * @returns {Promise} promise
 */
export function getUpdatedOccContext( occContext, objectArray, pci ) {
    let objectUids = [];
    objectArray.forEach( element => {
        objectUids.push( element.uid );
    } );
    return initOccContext( occContext, objectUids, pci );
}

/**
 * initOccContext
 * @param {*} occContext occContext
 * @param {*} objectUids objectUids
 * @param {*} pci pci
 * @returns {Promise} load promise
 */
function initOccContext( occContext, objectUids, pci ) {
    if( occContext && ( !objectUids || Array.isArray( objectUids ) && objectUids.length === 0 ) && typeof occContext === 'object' ) {
        occContext.update( { ...occContext.getValue(), pwaSelection: [] } );
        return AwPromiseService.instance.resolve( null );
    }
    if( !Array.isArray( objectUids ) ) {
        objectUids = [ objectUids ];
    }
    if( occContext ) {
        let objects = cdm.getObjects( objectUids );
        return epLoadService.loadAceObjects( objects ).then(
            function( elementsToSelect ) {
                if( objectUids && typeof occContext === 'object' ) {
                    occContext.update( { ...occContext.getValue(), pwaSelection: elementsToSelect } );
                }
                if( pci ) {
                    const supportedFeaturesObj = occMgmtStateHandler.getSupportedFeaturesFromPCI( pci );
                    mfeViewModelUtils.mergeValueInAtomicData( occContext, {
                        supportedFeatures: supportedFeaturesObj,
                        productContextInfo: pci
                    } );
                }
                return elementsToSelect;
            } );
    }
    return AwPromiseService.instance.resolve( null );
}

/**
 * closeSetEffectivityPanel
 * @param {String} panelId set effectivity panel id
 */
function closeSetEffectivityPanel( panelId ) {
    let commandId = appCtxService.getCtx( 'sidenavCommandId' );
    appCtxService.unRegisterCtx( 'activeToolsAndInfoCommand' );
    if( commandId ) {
        eventBus.publish( 'awsidenav.openClose', {
            id: panelId,
            commandId: commandId
        } );
    }
}

/**
 * This function returns empty effectivity object
 * @returns{object} empty obj
 */
export function clearPrevEffectivityObj() {
    return {};
}

/**
 * Auto-revise check
 * @param {*} selectedScope - scope for the selected object
 * @returns {Promise} revise promise
 */
export function performAutoReviseCheck( selectedScope ) {
    return epReviseHelper.checkAutoRevise( selectedScope, epReviseHelper.CONSTANTS.EDIT_OCCURRENCE_EFFECTIVITY ).then( ( response ) => {
        return Boolean( response );
    } );
}

export default {
    loadEffectivities,
    updateEffectivityList,
    initOccContext,
    getUpdatedOccContext,
    clearPrevEffectivityObj,
    performAutoReviseCheck,
    closeSetEffectivityPanel
};
