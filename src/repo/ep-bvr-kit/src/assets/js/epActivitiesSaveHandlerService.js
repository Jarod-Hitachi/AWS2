// @<COPYRIGHT>@
// ==================================================
// Copyright 2022.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

/**
 * @module js/epActivitiesSaveHandlerService
 */

import saveInputWriterService from 'js/saveInputWriterService';
import epSaveService from 'js/epSaveService';


/**
 * Save edits
 */
function saveEdits( dataSource ) {
    const modifiedProperties = dataSource.getAllModifiedPropertiesWithVMO();
    const saveInputWriter = saveInputWriterService.get();
    const relatedObjects = [];
    modifiedProperties.forEach( ( modifiedProperty ) => {
        // need to check if it is not already there
        relatedObjects.push( modifiedProperty.viewModelObject );
        modifiedProperty.viewModelProps.forEach( ( viewModelProp ) => {
            let dbValues = viewModelProp.dbValues;
            let value = viewModelProp.dbValue;
            dbValues[0] = value.toString();
            saveInputWriter.addModifiedProperty( modifiedProperty.viewModelObject.uid, viewModelProp.propertyName, dbValues );
        } );
    } );
    return epSaveService.saveChanges( saveInputWriter, true, relatedObjects );
}

/**
 * Return true if there are changes
 */
function isDirty( dataSource ) {
    return dataSource.getAllModifiedProperties().length !== 0;
}

let saveHandler = {
    saveEdits,
    isDirty
};

/**
 * Returns the save handler
 */
export function getSaveHandler() {
    return saveHandler;
}
const exports = {
    getSaveHandler
};

export default exports;
