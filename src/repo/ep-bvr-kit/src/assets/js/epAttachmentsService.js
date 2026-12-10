// @<COPYRIGHT>@
// ==================================================
// Copyright 2020.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

/*global
 */

/**
 * This service helps create and attach a dataset to an object.
 *
 * @module js/epAttachmentsService
 */
import _ from 'lodash';
import epSaveService from 'js/epSaveService';
import saveInputWriterService from 'js/saveInputWriterService';
import { constants as epSaveConstants } from 'js/epSaveConstants';
import eventBus from 'js/eventBus';
import fileStreamingUtils from 'js/fileStreamingUtils';
import cdm from 'soa/kernel/clientDataModel';
import soaSvc from 'soa/kernel/soaService';
import logger from 'js/logger';

/**
 * Create and attach the object.
 * @param {*} connectedToObject - object to connect to
 * @param {*} type - type of object
 * @param {*} relationType - relation type
 * @param {*} objectName - object name
 * @param {*} objectDesc - object description
 * @returns {*} - return Response Object
 */
function createAttachmentObjectAndAttach( connectedToObject, type, relationType, objectName, objectDesc ) {
    const newObjectUid = 'new_object_id' + Math.random().toString();
    const objectsToCreateEntry = {
        Object: {
            nameToValuesMap: {
                id: [ newObjectUid ],
                connectTo: [ connectedToObject.uid ],
                Type: [ getDatasetType( type ) ],
                RelationType: [ relationType ]
            }
        },
        ItemProps: {
            nameToValuesMap: {
                object_name: [ objectName ]
            }
        }
    };
    if( objectDesc ) {
        objectsToCreateEntry.ItemProps.nameToValuesMap.object_desc = [ objectDesc ];
    }
    let saveInputWriter = saveInputWriterService.get();
    saveInputWriter.addEntryToSection( epSaveConstants.OBJECTS_TO_CREATE, objectsToCreateEntry );
    return epSaveService.saveChanges( saveInputWriter, true, [ connectedToObject ] ).then( ( responseObj ) => {
        if( responseObj ) {
            return responseObj;
        }else if( !responseObj || responseObj.saveEvents === undefined ) { //Response is null if save action is cancelled(e.g. Revise action on released object before attaching a file is cancelled )
            //No save events in case the saveChanges fails
            eventBus.publish( 'progress.end' );
            eventBus.publish( 'epAttachFile.closePopupWindow' );
            return responseObj;
        }
    } );
}
/**
 * return the dataset type of an input object
 * @param {object} datasetTypeProp - Dataset type object
 * @returns {string} - return the dataset type
 */
function getDatasetType( datasetTypeProp ) {
    let datasetTypePropIn = datasetTypeProp.getValue ? datasetTypeProp.getValue() : datasetTypeProp.dbValue ? datasetTypeProp.dbValue : datasetTypeProp;
    //when input value into reference LOV directly, datasetTypeProp.dbValue.props will be undefined.
    let dtObjRefVals = _.get( datasetTypePropIn, 'props.object_string.dbValues' );
    let dtObjRefVal = '';
    if( dtObjRefVals && _.isArray( dtObjRefVals ) ) {
        dtObjRefVal = dtObjRefVals[ 0 ];
    } else {
        dtObjRefVal =  datasetTypePropIn;
    }

    return dtObjRefVal;
}

/**
 * Returns underlying Object for the given 'source' type.
 *
 * @param {String} targetUID - The UID of the IModelObject that will be the dropped onto (i.e. the data
 *            'target').
 *
 * @param {StringArray} fileTypes - The array with the set of unique file types.
 *
 * @return {Promise} A Promise that will be 'resolved' or 'rejected' when the service is invoked and its
 *         response data is available.
 */
function getDataTransferSourceTypes( targetUID, fileTypes ) {
    let targetObject = cdm.getObject( targetUID );
    let request = {
        parent: targetObject,
        fileExtensions: fileTypes
    };

    return soaSvc.postUnchecked( 'Internal-AWS2-2015-10-DataManagement', 'getDatasetTypesWithDefaultRelation',
        request ).then(
        function( response ) {
            if( response.partialErrors || response.PartialErrors || response.ServiceData &&
                response.ServiceData.partialErrors ) {
                return [];
            }

            let dsTypes = [];
            let output = response.output;
            if( output ) {
                for( let i = 0; i < output.length; i++ ) {
                    let dsInfos = output[ i ].datasetTypesWithDefaultRelInfo;
                    let dsInfo = dsInfos[ 0 ];
                    let dsUid = dsInfo.datasetType.uid;
                    let dsType = cdm.getObject( dsUid );
                    dsTypes.push( dsType );
                }
            }
            return dsTypes;
        },
        function( e ) {
            logger.trace( e );
            return [];
        } );
}

/**
 *
 * @param {object} saveResponse - this is the dataset output which returned from save soa call
 * @param {string}  dataSetType - dataset type
 * @param {object} fileInfo - fileInfo data which is returned from drag&drop event
 * @param {object} targetObject - targetObject for which the dataset will be attached
 * @return {Promise} promise object
 */
function  commitDataSetFiles( saveResponse, dataSetType, fileInfo, targetObject ) {
    let datasetUid = '';
    let namedReference = '';
    const datasetResultObjects = saveResponse.filter( saveResult => saveResult.saveResultObject.type === dataSetType );
    if( datasetResultObjects !== undefined && datasetResultObjects.length === 1 ) {
        let datasetObject = datasetResultObjects[ 0 ].saveResultObject;
        datasetUid = datasetObject.uid;
        namedReference = datasetObject.modelType.references[ 0 ].name;

        let refArray = datasetResultObjects[0].saveResultObject.modelType.references;
        let fileExtension = fileInfo.type.split( '/' ).pop();
        let relatedRefObjects = refArray.filter( ref => ref.name.toLowerCase().includes( fileExtension ) );
        if( relatedRefObjects.length !== 0 ) {
            namedReference = relatedRefObjects[0].name;
        }
    }

    return _getDatasetWriteTickets( datasetUid, dataSetType, fileInfo, namedReference ).then( async( response )=>{
        let ticket = response.commitInfo.map( ( val, i )=>{
            return val.datasetFileTicketInfos[i].ticket;
        } );

        const formData = new FormData();
        formData.append( 'fmsFile', fileInfo, fileInfo.name );
        formData.append( 'fmsTicket', ticket );
        fileStreamingUtils.uploadFile( formData ).then( ()=>{
            const { ticket, datasetFileInfo: { allowReplace, clientId, fileName, isText } } = response.commitInfo[ 0 ].datasetFileTicketInfos[ 0 ];

            const commitInput = [ {
                createNewVersion: true,
                dataset: response.commitInfo[0].dataset,
                datasetFileTicketInfos: [ {
                    ticket,
                    datasetFileInfo: {
                        allowReplace,
                        clientId,
                        fileName,
                        isText,
                        namedReferencedName: namedReference
                    }
                } ]
            } ];
            return soaSvc.postUnchecked( 'Core-2006-03-FileManagement', 'commitDatasetFiles', { commitInput }  ).then( ( res )=>{
                eventBus.publish( 'epAttachFile.datasetAttached', { dataset:commitInput[0].dataset, connectedToObject:targetObject } );
            } );
        } );
    } );
}

/**
 *
 * @param {IModelObject} datasetUid - Dataset to attach the file to.
 * @param {string} dataSetType - File type
 * @param {String} fileInfo  - Name of the file to attach.
 * @param {String} namedReferencedName - named referenced name
 *
 * @returns {Promise} Resolved with the result of the 'getDatasetWriteTickets' SOA call.
 */
function _getDatasetWriteTickets( datasetUid, dataSetType, fileInfo, namedReferencedName ) {
    let dataSet = {
        uid: datasetUid,
        type: dataSetType
    };

    let isText = dataSetType && dataSetType.toLowerCase() === 'text';
    let soaInput = {
        inputs: [ {
            createNewVersion: true,
            dataset: dataSet,
            datasetFileInfos: [ {
                allowReplace: true,
                fileName: fileInfo.name,
                isText: isText,
                namedReferencedName: namedReferencedName
            } ]
        } ]
    };

    return soaSvc.postUnchecked( 'Core-2006-03-FileManagement', 'getDatasetWriteTickets', soaInput );
}


export default {
    getDataTransferSourceTypes,
    createAttachmentObjectAndAttach,
    commitDataSetFiles
};
