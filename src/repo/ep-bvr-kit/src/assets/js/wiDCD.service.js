// @<COPYRIGHT>@
// ==================================================
// Copyright 2024.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

/**
 *
 * @module js/wiDCD.service
 */
import _ from 'lodash';
import eventBus from 'js/eventBus';
import cdm from 'soa/kernel/clientDataModel';
import appCtxService from 'js/appCtxService';
import wiEditorService from 'js/wiEditor.service';
import wiCkeditor5Service from 'js/wiCkeditor5Service';

const DCD_ELEMENT = 'dcd';
const DCD_TEXT_MARKER = '||';

/**
 *
 * @param {Array} selectedObjects selected objects
 */
function addSelectedDCDText( selectedObjects ) {
    if ( selectedObjects[0] ) {
        let uid = selectedObjects[0].uid ? selectedObjects[0].uid : selectedObjects[0];
        const selectedDCDObject = cdm.getObject( uid );

        eventBus.publish( 'wi.closeAutoPredictListPopup' );
        let dcdName = '';
        const selectedEditorInstanceId = wiEditorService.getSelectedEditorObjectData().editorInstanceId;
        const selectedEditorInstance = selectedEditorInstanceId && wiEditorService.getEditorInstance( selectedEditorInstanceId );

        if ( selectedEditorInstance && selectedDCDObject && selectedDCDObject.props.object_string.dbValues[0] ) {
            dcdName += selectedDCDObject.props.object_string.dbValues[0];
            const uid = selectedDCDObject.uid;
            const name = dcdName  + ' ' + ' ';
            wiCkeditor5Service.insertContent( selectedEditorInstance, DCD_TEXT_MARKER, DCD_ELEMENT, { uid, name } );
            let dirtyEditors = appCtxService.getCtx( 'wiEditor.dirtyEditor' );
            dirtyEditors[selectedEditorInstanceId].data.newlyAddedDCDUID.push( selectedDCDObject.uid );
            appCtxService.updatePartialCtx( 'wiEditor.dirtyEditor', dirtyEditors );
        }
    }
}

/**
 *
 * @param {String} filterString filter string
 * @returns {Object} filtered dcd list
 */
export function filterDCDList( filterString ) {
    let selectedObject = wiEditorService.getSelectedEditorObjectData().selectedObject;
    let dcdList = getDCDsList( selectedObject );
    let filteredListOfDcdTools = [];
    if( !filterString ) {
        filterString = '';
    }
    //To include * regex to search all dcd
    filterString = wiEditorService.replaceAll( filterString, '*', '' );

    for ( let i = 0; i < dcdList.length; i++ ) {
        let objectName = dcdList[i].props.object_string.uiValues[0];

        if ( objectName.toUpperCase().includes( filterString.toUpperCase() ) ) {
            filteredListOfDcdTools.push( dcdList[i] );
        }
    }

    return {
        filteredListOfDcdTools: filteredListOfDcdTools,
        selectedEditorNode:selectedObject,
        totalFound: filteredListOfDcdTools.length
    };
}


/**
 * @return {Object} :dcd list
 */
function getDCDsList( selectedObject ) {
    let dcdObjectList = [];
    if( selectedObject && selectedObject.props && selectedObject.props.mes0DCDNodes !== undefined ) {
        dcdObjectList = selectedObject.props.mes0DCDNodes.dbValues.map( uid => cdm.getObject( uid ) );
    }
    return dcdObjectList;
}

/**
 * Handle the events for newly added dcd which were returned from the save soa server call
 *
 * @param {Object} eventData - the save events as json object
 */
function addNewDCDInEditor( eventData ) {
    let dcdId;
    if( eventData.mes0DCDNodes ) {
        dcdId = eventData.mes0DCDNodes.relatedEvents.addedToRelation;
        addSelectedDCDText( dcdId );
    }
}

export default  {
    filterDCDList,
    addSelectedDCDText,
    addNewDCDInEditor
};
