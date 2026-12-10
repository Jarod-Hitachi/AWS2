/* eslint-disable max-lines */
//@<COPYRIGHT>@
//==================================================
//Copyright 2017.
//Siemens Product Lifecycle Management Software Inc.
//All Rights Reserved.
//==================================================
//@<COPYRIGHT>@
/*global
 define
 */

/**
 * @module js/variantMatrixTableDataService
 */

import appCtxSvc from 'js/appCtxService';
import vmPDService from 'js/variantMatrixPrepareDataService';
import policy from 'policies/variantMgmtPropertyPolicy';
import _propertyPolicySvc from 'soa/kernel/propertyPolicyService'
import _ from 'lodash';
import cdm from 'soa/kernel/clientDataModel';
'use strict';

var exports = {};

export let loadColumns = function(dataProvider) {

    dataProvider.columnConfig = {
        columns: [{
            name: 'awb0DisplayedName',
            enableFiltering: true,
            displayName: 'Element Name',
            typeName: 'Awb0DesignElement',
            menuItems: [],
            width: 200
        }, {
            name: 'awb0ArchetypeId',
            enableFiltering: true,
            displayName: 'Element ID',
            typeName: 'Awb0DesignElement',
            width: 100
        }, {
            name: 'awb0ArchetypeId',
            enableFiltering: true,
            displayName: 'Element ID',
            typeName: 'Awb0DesignElement',
            width: 100
        }, {
            name: 'awb0ArchetypeRevId',
            enableFiltering: true,
            displayName: 'Revision',
            typeName: 'Awb0DesignElement',
            width: 100
        }, {
            name: 'awb0ArchetypeRevName',
            enableFiltering: true,
            displayName: 'Revision Name',
            typeName: 'Awb0DesignElement',
            width: 300
        }, {
            name: 'awb0ArchetypeRevDescription',
            enableFiltering: true,
            displayName: 'Description',
            typeName: 'Awb0DesignElement',
            width: 300
        }, {
            name: 'awb0LogicalDesignator',
            enableFiltering: true,
            displayName: 'Logical Designator',
            typeName: 'Awb0DesignElement',
            width: 100
        }, {
            name: 'awb0Sequence',
            enableFiltering: true,
            displayName: 'Sequence',
            typeName: 'Awb0DesignElement',
            width: 50
        }, {
            name: 'awb0Quantity',
            enableFiltering: true,
            displayName: 'Quantity',
            typeName: 'Awb0DesignElement',
            width: 50
        }, {
            name: 'awb0UoM',
            enableFiltering: true,
            displayName: 'Unit Of Measure',
            typeName: 'Awb0DesignElement',
            width: 100
        }]
    };
};

export let umountPLTable = function() {
    appCtxSvc.updatePartialCtx("searchResponseInfo", '');
    // appCtxSvc.updatePartialCtx("aceActiveContext.context.supportedFeatures.Awb0EnableConfigurationPanelFeature", false);
    // appCtxSvc.updatePartialCtx("aceActiveContext.context.supportedFeatures.Awb0ResetFeature", false);
    appCtxSvc.unRegisterCtx("vmContext");
    vmPDService.deregister();
}

export let getRemoveElements2InputForVM = function(commandContext) {
    let selectedObjects = commandContext.selected;
    let input = [];
    for( let index = 0; index < selectedObjects.length; index++ ) {
        var productContext = appCtxSvc.getCtx("occmgmtContext");
        let removeElement2Input = {
            element: {
                uid: selectedObjects[ index ].uid,
                type: selectedObjects[ index ].type
            },
            productContextInfo: {
                uid: productContext.currentState.pci_uid,
                type: 'Awb0ProductContextInfo'
            }
        };
        input.push( removeElement2Input );
    }
    return input;
}

export let getRemovedElements = function( serviceData ) {
    var mselected = appCtxSvc.ctx.mselected.map( function( obj ) {
        return obj.uid;
    } );
    if( appCtxSvc.ctx[ appCtxSvc.ctx.aceActiveContext.key ].isMarkupEnabled && serviceData.updated ) {
        var mergedResponse = serviceData.deleted ? serviceData.updated.concat( serviceData.deleted ) : serviceData.updated;
        return _.intersection( mergedResponse, mselected );
    }
    return _.intersection( serviceData.deleted, mselected );
};


/**
 * Function handles the error from SOA and return partial error as well 
 * as the selected object count
 * @author: Rohan Patil
 */
export let getCountOfSelected= function (commandContext, serviceData){
     let selectedObjects = serviceData.selected;
     return {

        selectedObjects:selectedObjects,
        partialErrors:commandContext.partialErrors
     }

}

const LAUNCH_VM_SUMMARY_DIALOG_KEY = "launchVMSummaryDialog";

/**
 * Toggles the visibility of the Variant Matrix Summary Dialog in the application context.
 * 
 * This function checks the current status of the Variant Matrix Summary Dialog in the application
 * context. If the dialog is not currently visible, it registers a new context variable to indicate
 * that the dialog should be shown. If the dialog is currently visible, it updates the context
 * variable to hide the dialog.
 * 
 * @author : Ancy Mathai
 */
export let toggleVMSummaryDialogStatus = () => {
    const currentStatus = appCtxSvc.getCtx(LAUNCH_VM_SUMMARY_DIALOG_KEY);
    if(currentStatus === undefined) {
      appCtxSvc.registerCtx(LAUNCH_VM_SUMMARY_DIALOG_KEY, true);
    } else {
        appCtxSvc.updatePartialCtx(LAUNCH_VM_SUMMARY_DIALOG_KEY, !currentStatus);
    }
  
};

/**
 * Handles the partial erro from SOA and reruns the respective message
 * 
 * In this function it first checks if the object selected for removal is one
 * if there are mor than on object selected for removal it takes multiple messages and ID of object
 * and retuns it and if the single object is selected it retuns single object ID and message
 * @author: Rohan Patil
 */
export let processPartialErrors = function( serviceData ) {
    var name = [];
    var msgObj = {
        name: '',
        msg: '',
        level: 0
    };

    if( serviceData.partialErrors && appCtxSvc.ctx.mselected.length === 1 ) {
        name.push( appCtxSvc.ctx.mselected[ 0 ].props.awb0UnderlyingObject.uiValues[ 0 ] );
        msgObj.name += name[ 0 ];
        for( var x = 0; x < serviceData.partialErrors[ 0 ].errorValues.length; x++ ) {
            msgObj.msg += serviceData.partialErrors[ 0 ].errorValues[ x ].message;
            msgObj.msg += '<BR/>';
        }
        msgObj.level = _.max( [ msgObj.level, serviceData.partialErrors[ 0 ].errorValues[ 0 ].level ] );
    }
    else if( serviceData.partialErrors && appCtxSvc.ctx.mselected.length > 1 ){
        let getErrorObjects=serviceData.partialErrors.map(item=>item.uid);
        let getErrorUids= getErrorObjects.map(uids => cdm.getObject(uids))
        let getDisplayName= getErrorUids.map(name=>name.props.awb0UnderlyingObject.uiValues[0])
        name.push(getDisplayName);
        msgObj.name += name;
        msgObj.msg = 
        serviceData.partialErrors.map(partialError => 
        partialError.errorValues
            .map(errorValue => errorValue.message + '<BR/>')
            .join('')
    )
    .join('');
    }
    return msgObj;
};


export let registerPropertyPolicyForVariantMatrix = function() {
    return _propertyPolicySvc.register(policy, "vm3_policy");
}
export default exports = {
    loadColumns,
    umountPLTable,
    getRemoveElements2InputForVM,
    getRemovedElements,
    processPartialErrors,
    registerPropertyPolicyForVariantMatrix,
    getCountOfSelected,
    toggleVMSummaryDialogStatus
}