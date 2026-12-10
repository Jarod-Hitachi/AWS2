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
 * Simple view mode service. 
 *
 * @module js/variantMatrixTable2HeaderService
 */
import * as app from 'app';
import $ from 'jquery';
import notyService from 'js/NotyModule';
import adapterSvc from 'js/adapterService';
import appCtxService from 'js/appCtxService';
import commandPanelService from 'js/commandPanel.service';
import eventBus from 'js/eventBus';
import localeService from 'js/localeService';
import messagingSvc from 'js/messagingService';
import 'js/selection.service';
import 'js/selectionHelper';
import 'js/selectionModelFactory';
import tcClpbrdSvc from "js/tcClipboardService";
import 'js/typeDisplayName.service';
import vmPDService from 'js/variantMatrixPrepareDataService';
import vmoService from 'js/viewModelObjectService';
import _ from 'lodash';
import 'soa/dataManagementService';
import cdm from 'soa/kernel/clientDataModel';
import 'soa/kernel/propertyPolicyService';
import 'soa/kernel/soaService';
import _soaSVC from 'soa/kernel/soaService';
'use strict';

var exports = {};
var details1 = [];
var failureSkus;
// var saveAsService = app1.getInjector().get('saveAsService');
var cellProperty = appCtxService.getCtx("preferences.VM_Matrix_Cell_Attribute[0]");
var productPasteErr;
var clipboardEmptyErr;
var productErrS;
var productIndepErr;
var productOverlapsErr;
var OkText;
var SelectTitle;
var UnselectTitle;
var OpenTitle;
var SaveAsTitle;
var NewTitle;
var CopyTitle;
var PasteTitle;
var ValidateTitle;
var CutTitle;
var example = [];
var VM_disable_edit_matrix_for_status;

export let updateHeader = function (headerData, displayNameDetails) {

    details1 = [];
    /*
    uiLayoutService.themeAndLayout();
    uiLayoutService.reSetAwTableHeader();
    uiLayoutService.setHeaderHeightOnPreferences();
    uiLayoutService.hideVerticalBar();
    */
    productPasteErr = getLocalizedMessage("VMProductPasteMsg");
    clipboardEmptyErr = getLocalizedMessage("VMClipboardEmpty");
    productErrS = getLocalizedMessage("VMProduct");
    productIndepErr = getLocalizedMessage("VMIndependentVariant");
    productOverlapsErr = getLocalizedMessage("VMVariantOverlaps");
    OkText = getLocalizedMessage("VMOk");
    SelectTitle = getLocalizedMessage("VMSelect");
    UnselectTitle = getLocalizedMessage("VMUnSelect");
    OpenTitle = getLocalizedMessage("VMOpen");
    SaveAsTitle = getLocalizedMessage("VMSaveAs");
    NewTitle = getLocalizedMessage("VMNew");
    CopyTitle = getLocalizedMessage("VMCopy");
    PasteTitle = getLocalizedMessage("VMPaste");
    ValidateTitle = getLocalizedMessage("izValidateTitle");
    CutTitle = getLocalizedMessage("VMCut");
    var propertyToDisplay = appCtxService.getCtx("preferences.VM_Product_Header_Display_Property[0]");
    // var editTemplate = '<div ng-if="!row.entity.editable" >{{COL_FIELD.cellOldData.occurrence.props.awb0Quantity.dbValues[0]}}</div><div ng-if="row.entity.editable"><input ng-model="MODEL_COL_FIELD.cellOldData.occurrence.props.awb0Quantity.dbValues[0]" ng-change="grid.appScope.objectHasChanged(COL_FIELD)" style="height:25px;text-overflow:ellipsis" ></div>'
    appCtxService.updatePartialCtx("VMHeaderLength", headerData.length);
    appCtxService.updatePartialCtx("VMReleasedHeaderLength", 0);
    for (var i = 0; i < headerData.length; i++) {
        var jsonObj = {};
        if (!_.isUndefined(headerData[i].props.awb0UnderlyingObject) && !_.isNull(headerData[i].props.awb0UnderlyingObject.dbValues[0])) {

            jsonObj.field = headerData[i].props.awb0UnderlyingObject.dbValues[0];
            var displayname = headerData[i].props[propertyToDisplay];
            jsonObj.displayName = displayname.uiValues[0];
            jsonObj.headerTooltip = true;
            jsonObj.cellTooltip = true;
            jsonObj.width = "35";
            jsonObj.colObj = headerData[i];
            jsonObj.enableHiding = false;
            jsonObj.cellTooltip = true;
            var disablecellArrValue = appCtxService.getCtx("preferences.VM_disable_edit_matrix_for_status");
            var disableCellValue;
            var boolprefAnyValue = false;
            var boolprefNonValue = false;
            for (var j = 0; j < disablecellArrValue.length; j++) {
                disableCellValue = disablecellArrValue[j];
                if (disableCellValue === 'any') {
                    boolprefAnyValue = true;
                    if (jsonObj.colObj.props.awb0ArchetypeRevRelStatus.dbValues.length === 0) {
                        jsonObj.cellTemplate = '<div ng-if="!row.entity.editable"> <div ng-if="!row.entity.isSubstitute"> <div title="{{COL_FIELD.info}}" tooltip-placement="right" class="ui-grid-cell-contents" style="text-overflow:ellipsis"> {{COL_FIELD.cellOldData.occurrence.props.' + cellProperty + '.dbValues[0]}}</div> </div> <div ng-if="row.entity.isSubstitute"> <div title="{{COL_FIELD.info}}" tooltip-placement="right" class="ui-grid-cell-contents" style="text-overflow:ellipsis"> {{COL_FIELD.substituteValue}}</div> </div> </div> <div ng-if="row.entity.editable"> <div ng-if="row.entity.isModule"> <div title="{{COL_FIELD.info}}" tooltip-placement="right" class="ui-grid-cell-contents" style="text-overflow:ellipsis"> {{COL_FIELD.cellOldData.occurrence.props.' + cellProperty + '.dbValues[0]}}</div> </div> <div ng-if="!row.entity.isSubstitute && !row.entity.isModule"> <div title="{{COL_FIELD.info}}" tooltip-placement="right"> <input ng-init="grid.appScope.handleAutoPaste($index)" ng-model="MODEL_COL_FIELD.cellOldData.occurrence.props.' + cellProperty + '.dbValues[0]" ng-change="grid.appScope.objectHasChanged(COL_FIELD)" style="height:25px;text-overflow:ellipsis!important" puid={{MODEL_COL_FIELD.cellOldData.occurrence.uid}} ptype={{MODEL_COL_FIELD.cellOldData.occurrence.type}}> </div> </div> <div ng-if="row.entity.isSubstitute"> <div title="{{COL_FIELD.info}}" tooltip-placement="right"> <input class="substituteCheckBox" COL_FIELD.rowSubstitute.uid type="checkbox" ng-init="grid.appScope.loadSubs(COL_FIELD)" ng-model="MODEL_COL_FIELD.isChecked" ng-click="grid.appScope.subsHasChanged($event)" ng-mousedown="grid.appScope.validateSubsCheckBox($event)" puid="" ptype="" handledload=f suid={{MODEL_COL_FIELD.rowSubstitute.uid}} stype={{MODEL_COL_FIELD.rowSubstitute.type}}> </div> </div> </div>'

                    } else {
                        var relHeaderIx = appCtxService.getCtx("VMReleasedHeaderLength");
                        appCtxService.updatePartialCtx("VMReleasedHeaderLength", (parseInt(relHeaderIx) + 1));

                        jsonObj.cellTemplate = '<div title="{{COL_FIELD.info}}" ><div class="ui-grid-cell-contents" style="text-overflow:ellipsis" context-menu="grid.appScope.contextmenuOptions(row)" data-target="matrixMenu" >{{COL_FIELD.cellOldData.occurrence.props.' + cellProperty + '.dbValues[0]}}</div></div>'
                    }
                }
                else if (disableCellValue === 'none') {
                    boolprefNonValue = true;
                    if (jsonObj.colObj.props && jsonObj.colObj.props.is_modifiable && jsonObj.colObj.props.is_modifiable.dbValues && jsonObj.colObj.props.is_modifiable.dbValues[0] === '1') {
                        jsonObj.cellTemplate = '<div ng-if="!row.entity.editable"> <div ng-if="!row.entity.isSubstitute"> <div title="{{COL_FIELD.info}}" tooltip-placement="right" class="ui-grid-cell-contents" style="text-overflow:ellipsis"> {{COL_FIELD.cellOldData.occurrence.props.' + cellProperty + '.dbValues[0]}}</div> </div> <div ng-if="row.entity.isSubstitute"> <div title="{{COL_FIELD.info}}" tooltip-placement="right" class="ui-grid-cell-contents" style="text-overflow:ellipsis"> {{COL_FIELD.substituteValue}}</div> </div> </div> <div ng-if="row.entity.editable"> <div ng-if="row.entity.isModule"> <div title="{{COL_FIELD.info}}" tooltip-placement="right" class="ui-grid-cell-contents" style="text-overflow:ellipsis"> {{COL_FIELD.cellOldData.occurrence.props.' + cellProperty + '.dbValues[0]}}</div> </div> <div ng-if="!row.entity.isSubstitute && !row.entity.isModule"> <div title="{{COL_FIELD.info}}" tooltip-placement="right"> <input ng-init="grid.appScope.handleAutoPaste($index)" ng-model="MODEL_COL_FIELD.cellOldData.occurrence.props.' + cellProperty + '.dbValues[0]" ng-change="grid.appScope.objectHasChanged(COL_FIELD)" style="height:25px;text-overflow:ellipsis!important" puid={{MODEL_COL_FIELD.cellOldData.occurrence.uid}} ptype={{MODEL_COL_FIELD.cellOldData.occurrence.type}}> </div> </div> <div ng-if="row.entity.isSubstitute"> <div title="{{COL_FIELD.info}}" tooltip-placement="right"> <input class="substituteCheckBox" COL_FIELD.rowSubstitute.uid type="checkbox" ng-init="grid.appScope.loadSubs(COL_FIELD)" ng-model="MODEL_COL_FIELD.isChecked" ng-click="grid.appScope.subsHasChanged($event)" ng-mousedown="grid.appScope.validateSubsCheckBox($event)" puid="" ptype="" handledload=f suid={{MODEL_COL_FIELD.rowSubstitute.uid}} stype={{MODEL_COL_FIELD.rowSubstitute.type}}> </div> </div> </div>'

                    }
                    else {
                        var relHeaderIx = appCtxService.getCtx("VMReleasedHeaderLength");
                        appCtxService.updatePartialCtx("VMReleasedHeaderLength", (parseInt(relHeaderIx) + 1));
                        jsonObj.cellTemplate = '<div title="{{COL_FIELD.info}}" ><div class="ui-grid-cell-contents" style="text-overflow:ellipsis" context-menu="grid.appScope.contextmenuOptions(row)" data-target="matrixMenu" >{{COL_FIELD.cellOldData.occurrence.props.' + cellProperty + '.dbValues[0]}}</div></div>'

                    }

                }
                else {
                    //var displayMessage="VM_disable_edit_matrix_for_status  Preference value cannot set more than one value"
                    var displayMessage = getLocalizedMessage("VM_disable_edit_matrix_for_status");

                    if ((boolprefAnyValue || boolprefNonValue) && disablecellArrValue.length > 1) {


                        messagingSvc.showInfo(displayMessage);
                        var relHeaderIx = appCtxService.getCtx("VMReleasedHeaderLength");
                        appCtxService.updatePartialCtx("VMReleasedHeaderLength", (parseInt(relHeaderIx) + 1));
                        jsonObj.cellTemplate = '<div title="{{COL_FIELD.info}}" ><div class="ui-grid-cell-contents" style="text-overflow:ellipsis" context-menu="grid.appScope.contextmenuOptions(row)" data-target="matrixMenu" >{{COL_FIELD.cellOldData.occurrence.props.' + cellProperty + '.dbValues[0]}}</div></div>'


                    }
                    else {
                        var prefStatusArrValue;
                        if (jsonObj.colObj.props.awb0ArchetypeRevRelStatus.dbValues && jsonObj.colObj.props.awb0ArchetypeRevRelStatus.dbValues.length > 0) {
                            prefStatusArrValue = appCtxService.getCtx("preferences.VM_disable_edit_matrix_for_status");
                            for (var k = 0; k < prefStatusArrValue.length; k++) {

                                var prefValue = prefStatusArrValue[k];
                                var dispReleaseValue = [];
                                var checkValue = false;
                                dispReleaseValue = jsonObj.colObj.props.awb0ArchetypeRevRelStatus.displayValues;
                                for (var m = 0; m < dispReleaseValue.length && checkValue == false; m++) {

                                    var dispReleasestatusValue = dispReleaseValue[m];
                                    if (prefValue === dispReleasestatusValue) {
                                        checkValue = true;
                                        var relHeaderIx = appCtxService.getCtx("VMReleasedHeaderLength");

                                        appCtxService.updatePartialCtx("VMReleasedHeaderLength", (parseInt(relHeaderIx) + 1));
                                        jsonObj.cellTemplate = '<div title="{{COL_FIELD.info}}" ><div class="ui-grid-cell-contents" style="text-overflow:ellipsis" context-menu="grid.appScope.contextmenuOptions(row)" data-target="matrixMenu" >{{COL_FIELD.cellOldData.occurrence.props.' + cellProperty + '.dbValues[0]}}</div></div>'
                                    } else {
                                        jsonObj.cellTemplate = '<div ng-if="!row.entity.editable"> <div ng-if="!row.entity.isSubstitute"> <div title="{{COL_FIELD.info}}" tooltip-placement="right" class="ui-grid-cell-contents" style="text-overflow:ellipsis"> {{COL_FIELD.cellOldData.occurrence.props.' + cellProperty + '.dbValues[0]}}</div> </div> <div ng-if="row.entity.isSubstitute"> <div title="{{COL_FIELD.info}}" tooltip-placement="right" class="ui-grid-cell-contents" style="text-overflow:ellipsis"> {{COL_FIELD.substituteValue}}</div> </div> </div> <div ng-if="row.entity.editable"> <div ng-if="row.entity.isModule"> <div title="{{COL_FIELD.info}}" tooltip-placement="right" class="ui-grid-cell-contents" style="text-overflow:ellipsis"> {{COL_FIELD.cellOldData.occurrence.props.' + cellProperty + '.dbValues[0]}}</div> </div> <div ng-if="!row.entity.isSubstitute && !row.entity.isModule"> <div title="{{COL_FIELD.info}}" tooltip-placement="right"> <input ng-init="grid.appScope.handleAutoPaste($index)" ng-model="MODEL_COL_FIELD.cellOldData.occurrence.props.' + cellProperty + '.dbValues[0]" ng-change="grid.appScope.objectHasChanged(COL_FIELD)" style="height:25px;text-overflow:ellipsis!important" puid={{MODEL_COL_FIELD.cellOldData.occurrence.uid}} ptype={{MODEL_COL_FIELD.cellOldData.occurrence.type}}> </div> </div> <div ng-if="row.entity.isSubstitute"> <div title="{{COL_FIELD.info}}" tooltip-placement="right"> <input class="substituteCheckBox" COL_FIELD.rowSubstitute.uid type="checkbox" ng-init="grid.appScope.loadSubs(COL_FIELD)" ng-model="MODEL_COL_FIELD.isChecked" ng-click="grid.appScope.subsHasChanged($event)" ng-mousedown="grid.appScope.validateSubsCheckBox($event)" puid="" ptype="" handledload=f suid={{MODEL_COL_FIELD.rowSubstitute.uid}} stype={{MODEL_COL_FIELD.rowSubstitute.type}}> </div> </div> </div>'

                                    }
                                }
                            }
                        }
                        else {
                            var relHeaderIx = appCtxService.getCtx("VMReleasedHeaderLength");
                            appCtxService.updatePartialCtx("VMReleasedHeaderLength", (parseInt(relHeaderIx) + 1));
                            jsonObj.cellTemplate = '<div title="{{COL_FIELD.info}}" ><div class="ui-grid-cell-contents" style="text-overflow:ellipsis" context-menu="grid.appScope.contextmenuOptions(row)" data-target="matrixMenu" >{{COL_FIELD.cellOldData.occurrence.props.' + cellProperty + '.dbValues[0]}}</div></div>'


                        }
                    }


                }

            }
            jsonObj.cellClass = function (grid, row, col, rowRenderIndex, colRenderIndex) {
                var rowIndex = rowRenderIndex
            }

            details1[i] = jsonObj;
        } else {

            var displayVal = "????";
            if (!_.isUndefined(displayNameDetails)) {
                displayVal = displayNameDetails.get(headerData[i].uid);
            }


            jsonObj.field = displayVal;
            jsonObj.displayName = displayVal;
            jsonObj.headerTooltip = true;
            jsonObj.cellTooltip = true;
            jsonObj.width = "35";
            jsonObj.enableHiding = false;
            jsonObj.cellTooltip = true;

            details1[i] = jsonObj;
        }
    }

    return details1;
};

var getLocalizedMessage = function (key) {
    var resource = app.getBaseUrlPath() + '/i18n/variantMatrixMessages';
    var localTextBundle = localeService.getLoadedText(resource);
    return localTextBundle[key];
}

export let getTable2HearderInfo = function () {
    return details1;
};

export let activateSaveAsCommandPanelForProduct = function (input) {
    var selectedObj = cdm.getObject(input.selectedObjUid);
    var commandId = input.commandId;
    var location = input.location;
    var openNewRevision = input.openNewRevision;
    var showOpenNewRevisionCheckbox = input.showOpenNewRevisionCheckbox;
    var push = input.push;
    var closeWhenCommandHidden = input.closeWhenCommandHidden;
    var config = input.config;
    const copyOverEnabled = input.copyOverEnabled;
    var selectedObjs = [];
    selectedObjs.push(selectedObj);
    var adaptedObjsPromise = adapterSvc.getAdaptedObjects(selectedObjs);
    adaptedObjsPromise.then(function (adaptedObjs) {
        var context = {
            SelectedObjects: [adaptedObjs[0]]
        };
        if (openNewRevision === undefined) {
            openNewRevision = false;
        }
        if (showOpenNewRevisionCheckbox === undefined) {
            showOpenNewRevisionCheckbox = false;
        }
        if (copyOverEnabled) {
            context.CopyOverEnabled = false;
        }
        context.OpenNewRevision = openNewRevision;
        context.showOpenNewRevisionCheckbox = showOpenNewRevisionCheckbox;

        if (commandId) { 
            setTimeout(function() {
            commandPanelService.activateCommandPanel(commandId, location, context, push, closeWhenCommandHidden, config); 
            }, 1000);
        }
    });
    if(commandId == "Awp0ShowRevision") {
        let dataSource = vmPDService.getDataSource();
        dataSource.setSaveAsInprogress(true);
    }
    
}

export let performProductCut = function (input) {

    var parentObj = appCtxService.getCtx("prevSelected");
    var objectToCut = cdm.getObject(input.selectedObjUid);

    var cutJsonObj = {
        "inputData": [{
            "childrenObj": [objectToCut],
            "clientId": "",
            "parentObj": {
                "uid": parentObj.uid,
                "type": parentObj.type
            },
            "propertyName": "Vm3HasVariants"
        }]
    }

    return _soaSVC.post('Core-2014-10-DataManagement', 'removeChildren', cutJsonObj).then(
        function (response) {
            eventBus.publish("variantMatrix.cutSuccessful", objectToCut.uid);
        }
    )

}
export let performProductSelect = function (commandContext) {
    let cmdContext;
    if(commandContext.commandContext) {
        cmdContext = commandContext.commandContext;
    } else {
        cmdContext = commandContext;
    }
    //subPanelContext.pwaSelectionModel.setSelection([cdm.getObject(uid)]);
    var headerMo = getTable2HearderInfo().find(obj => {
        return obj.field === cmdContext.gridContext.columnDef.field
    }).colObj;
    appCtxService.updatePartialCtx("occmgmtContext.selectedColumn", cmdContext.gridContext.columnDef.field);
    cmdContext.selectionData.update({ selected: [headerMo] });
    //selectionService.updateSelection( [headerMo], appCtxService.getCtx("pselected") );
    //appCtxService.updatePartialCtx( 'selected', product );
    // headerMo.xrtType = "SUMMARY";
    // let vmo = vmoService.constructViewModelObjectFromModelObject( headerMo, 'edit', null, null, true );
    // vmo.xrtType = "SUMMARY";
    // eventBus.publish('variantMatrixTable.gridSelection', {
    //     selectedObjects: [headerMo]
    // });
    // var locationCtx = appCtxService.getCtx("locationContext");
    //         appCtxService.updateCtx("locationContext", {
    //             "ActiveWorkspace:Location": locationCtx["ActiveWorkspace:Location"],
    //             "ActiveWorkspace:SubLocation": locationCtx["ActiveWorkspace:SubLocation"],
    //             modelObject: headerMo
    //         }), vmo = vmoService.constructViewModelObjectFromModelObject(headerMo, 'edit', null, null, true), selectionService.updateSelection(vmo);
}

export let performProductUnSelect = function (commandContext) {
    let selected = appCtxService.getCtx("prevSelected");
    commandContext.dataProvider.selectNone();
    var headerCellElements = $(".aw-splm-tableHeaderCellSelected");
    for (let k = 0; k < headerCellElements.length; k++) {
        headerCellElements[k].classList.remove("aw-splm-tableHeaderCellSelected");
    }
    commandContext.dataProvider.gridContextDispatcher({
        type: 'UPDATE_VALUES',
        selectedColumn: null
    });
    appCtxService.updatePartialCtx("occmgmtContext.selectedColumn", "");
    commandContext.selectionData.update({ selected: [selected] });
}

export let performProductPaste = function (commandContext) {
    let clpbrdContents = tcClpbrdSvc.getContents();
    let targetColumnUid = commandContext.gridContext.columnDef.field;
    var buttonsArr = [];
    var button = {};
    button.addClass = "btn btn-notify", button.text = OkText, button.onClick = function ($noty) {
        $noty.close();
    }, buttonsArr.push(button)
    let productPasteErr = getLocalizedMessage("VMProductPasteMsg");
    let clipboardEmptyErr = getLocalizedMessage("VMClipboardEmpty");

    if (!clpbrdContents || clpbrdContents.length == 0) {
        notyService.showWarning(clipboardEmptyErr, buttonsArr);
    } else {
        let sourceProduct = clpbrdContents[0];
        let column = getTable2HearderInfo().find((element) => element.field == sourceProduct.uid);
        if (!column) {
            notyService.showWarning(clipboardEmptyErr, buttonsArr);
        } else {
            let viewModelCollection = commandContext.dataProvider.getViewModelCollection().getLoadedViewModelObjects();
            let foundQtyValue = viewModelCollection.find((element) => element.props[targetColumnUid].uiValue != "");
            if (foundQtyValue) {
                notyService.showWarning(productPasteErr, buttonsArr);
            } else {
                eventBus.publish("awp.startEdit");
                viewModelCollection.forEach(vmo => {
                    let sourceProp = vmo.props[targetColumnUid];
                    let targetProp = vmo.props[sourceProduct.uid];
                    if (sourceProp.uiValue != targetProp.uiValue) {
                        sourceProp.uiValue = targetProp.uiValue;
                        sourceProp.dbValue = targetProp.dbValue;
                        sourceProp.displayValues = targetProp.displayValues;
                        sourceProp.value = targetProp.value;
                        sourceProp.newDisplayValues = targetProp.prevDisplayValues;
                        sourceProp.valueUpdated = true;
                    }
                });
                eventBus.publish('variantMatrixTable.plTable.clientRefresh');
            }

        }
    }

}
export let validateColumn = function (commandContext) {
    var validateSkus = getTable2HearderInfo().find(obj => {
        return obj.field === commandContext.gridContext.columnDef.field
    }).colObj;
    var dependentData = [];
    Object.keys(failureSkus).forEach(function (key) {
        if (key === validateSkus.uid) {
            var similarSkusLength = failureSkus[key];
            for (var si = 0; si < similarSkusLength.length; si++) {
                var validateVmoS = vmoService.createViewModelObject(
                    similarSkusLength[si], null);
                dependentData.push(validateVmoS.cellHeader1);
            }
        }
    })
    var buttonsArr = [];
    var button = {};
    button.addClass = "btn btn-notify", button.text = OkText, button.onClick = function ($noty) {
        $noty.close();
    }, buttonsArr.push(button)
    if (dependentData.length > 0) {
        var errStr = productErrS + " " + validateSkus.props.object_string.dbValues[0] + " " + productOverlapsErr + " " + dependentData;
        notyService.showWarning(errStr, buttonsArr)

    } else {
        var errStr = productErrS + " " + validateSkus.props.object_string.dbValues[0] + " " + productIndepErr;
        notyService.showWarning(errStr, buttonsArr)
    }
}

eventBus.subscribe('cdm.failedobject', function(data) {
    failureSkus = data.cmpMap;
    var objData = getTable2HearderInfo();//angular.element(document.getElementById('validate')).scope().validate();
    Object.keys(failureSkus).forEach(function(key) {
        var failureKey = key;
        for (var fails = 0; fails < objData.length; fails++) {
            if (failureKey === objData[fails].colDef.colObj.uid) {
                //uiLayoutService.failureSkusHeader(objData[fails].uid);
                var headerColor = document.createElement("STYLE");
                var headerLoop = document.createTextNode(".ui-grid-top-panel .ui-grid-col" + objData[fails].uid + "{color : red;}");
                headerColor.appendChild(headerLoop);
                document.head.appendChild(headerColor);
            }
        }
    })
});

export let getColumnObject = function(uid, commandContext) {
    let columnObject = cdm.getObject(uid);
    if(commandContext?.context?.occContext !== null) {
        commandContext.occContext = commandContext.context.occContext;
    }
    return columnObject;
}

export default exports = {
    updateHeader,
    getTable2HearderInfo,
    activateSaveAsCommandPanelForProduct,
    performProductCut,
    performProductSelect,
    performProductUnSelect,
    performProductPaste,
    validateColumn,
    getColumnObject
};