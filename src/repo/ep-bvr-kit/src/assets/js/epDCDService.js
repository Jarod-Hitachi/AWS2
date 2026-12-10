// @<COPYRIGHT>@
// ==================================================
// Copyright 2024.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

/**
 * DCD Service for EasyPlan.
 *
 * @module js/epDCDService
 */
import epLoadService from 'js/epLoadService';
import epLoadInputHelper from 'js/epLoadInputHelper';
import AwPromiseService from 'js/awPromiseService';
import mfeVMOService from 'js/services/mfeViewModelObjectLifeCycleService';
import epObjectPropertyCacheService from 'js/epObjectPropertyCacheService';
import saveInputWriterService from 'js/saveInputWriterService';
import epSaveService from 'js/epSaveService';
import cdm from 'soa/kernel/clientDataModel';
import { constants as epBvrConstants } from 'js/epBvrConstants';
import epTableService from 'js/epTableService';

let persistentModelObjects = {};
const DCD_FORM = 'DCDForm';

/**
 * Get the list of DCDs
 * @param {Object} object selected object
 * @param {String} loadType load type
 * @returns {String} name of the load type
 */
export function getDCDsList( object, loadType ) {
    if ( object ) {
        const loadTypeInput = epLoadInputHelper.getLoadTypeInputs( [ loadType ], object );
        const attachedDcd = [];
        const dcdPersistentUidArray = [];

        return epLoadService.loadObject( loadTypeInput, false ).then( ( response ) => {
            if( response.relatedObjectsMap ) {
                const dcdUidArray = response.relatedObjectsMap[object].additionalPropertiesMap2.DCDs;
                dcdUidArray.map( ( uid ) => dcdPersistentUidArray.push(  response.relatedObjectsMap[uid].additionalPropertiesMap2.DCDForm[0] ) );
                let runtimeModelObjects = Object.keys( response.ServiceData.modelObjects ).filter( key => dcdUidArray.includes( key ) );
                let modelObjects = response.ServiceData.modelObjects;

                runtimeModelObjects.forEach( ( obj ) => {
                    const vmo = mfeVMOService.createViewModelObjectFromModelObject( obj );
                    attachedDcd.push( vmo );
                } );
                dcdPersistentUidArray.forEach( ( uid ) => {
                    persistentModelObjects[uid] = modelObjects[uid];
                } );
            }
            return {
                totalFound: attachedDcd.length,
                searchResults: attachedDcd
            };
        } );
    }
    return AwPromiseService.instance.resolve( {
        totalFound: 0,
        searchResults: []
    } );
}

/**
 * Get the persistent object from runtime object
 * @param {String} runtimeUid runtime srno uid
 * @returns {Object} form model object
 */
export function getPersistentObjFromRuntime( runtimeUid ) {
    const result = epObjectPropertyCacheService.getProperty( runtimeUid, DCD_FORM );
    return persistentModelObjects[result[0]];
}

/**
 * Update dcd name property
 * @param {Object} selectedObject selected object
 * @param {Object} parentUid srno uid
 * @param {String} updatedPropvalue updated property value
 * @param {String} oldPropvalue old property value
 */
export function setDCDName( selectedObject, parentUid, updatedPropvalue, oldPropvalue ) {
    if( oldPropvalue !== updatedPropvalue ) {
        let relatedObjects = [];
        const saveInputWriter = saveInputWriterService.get();
        const parentObj = cdm.getObject( parentUid );
        relatedObjects.push( parentObj );

        let objectUid = [ selectedObject.uid ];
        relatedObjects.push( selectedObject );
        saveInputWriter.addModifiedPropertyforObjects( objectUid, epBvrConstants.BL_GDE_NAME, [ updatedPropvalue ] );
        return epSaveService.saveChanges( saveInputWriter, true, relatedObjects );
    }
}

/**
 * Handle the events which were returned from the save soa server call
 *
 * @param {Object} saveEvents - the save events as json object
 * @param {String} relationNames - the relation type names
 * @param {Object} dataProvider - the table data provider
 * @param {String} inputObjectUid - selected tab scopeObject Uid
 * @param {Boolean} selectAddedObjects - flag indicating if the added objects should be selected
 * @returns {Array} objects to be selected
 */
export function handleAddRemoveSaveEvents( saveEvents, relationNames, dataProvider, inputObjectUid, selectAddedObjects = true ) {
    let filteredPersistentObject;
    Object.keys( saveEvents ).forEach( key => {
        if( key === DCD_FORM ) {
            filteredPersistentObject = saveEvents[key].relatedEvents.create[0];
        }
    } );
    if( filteredPersistentObject !== undefined ) {
        epObjectPropertyCacheService.setProperty( saveEvents[DCD_FORM].eventObjectUid, DCD_FORM, [ filteredPersistentObject ] );
        const persistentObj = cdm.getObject( filteredPersistentObject );
        //updating the local copy of persistent object vmos
        persistentModelObjects[filteredPersistentObject] = persistentObj;
    }

    return epTableService.handleAddRemoveSaveEvents( saveEvents, relationNames, dataProvider, inputObjectUid, selectAddedObjects );
}

const exports = {
    getDCDsList,
    getPersistentObjFromRuntime,
    setDCDName,
    handleAddRemoveSaveEvents
};

export default exports;
