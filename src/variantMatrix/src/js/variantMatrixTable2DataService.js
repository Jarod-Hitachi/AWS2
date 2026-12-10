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
 * @module js/variantMatrixTable2DataService
 */
import app from 'app';
import $ from 'jquery';
import notyService from 'js/NotyModule';
import appCtxService from 'js/appCtxService';
import eventBus from 'js/eventBus';
import localeService from 'js/localeService';
import 'js/variantMatrixsubstitutesService';
import 'js/viewModelObjectService';
import _ from 'lodash';
import soa_dataManagementService from 'soa/dataManagementService';
import soa_kernel_clientDataModel from 'soa/kernel/clientDataModel';
import soa_kernel_soaService from 'soa/kernel/soaService';
import vmPrepareDataService from 'js/variantMatrixPrepareDataService';


'use strict';

var exports = {};

var cellObjects = [];
var validateValuesMap = {};
var objectsLoadedList = [];
var table1dataForHide = [];
var archetypeIdOFTable1Data = {};
var validateValuesMapForFilter = {};
var propertyNames = appCtxService.getCtx("preferences.VM_Matrix_Cell_Attribute[0]");
let hideRow = [];

export let updateData = function (skuData, plData, headerResponse) {
    var table2CellIx = 0;
    archetypeIdOFTable1Data = {};
    validateValuesMap = {};
    objectsLoadedList = [];
    table1dataForHide = plData;
    validateValuesMapForFilter = {};

    var rowExSubstitute = 0;
    if(plData?.length > 0) {
        for (var rowIx = 0; rowIx < plData.length; rowIx++) {

            var rowObjFromPL = plData[rowIx];
            var rowDString = "Part: " + plData[rowIx].cellHeader1;
            var rowRootID;
            var underlyingObject;
            var cellJSONObj = {};

            if (rowObjFromPL.modelType.typeHierarchyArray.indexOf("Awb0ConditionalElement") > -1) {
                rowRootID = plData[rowIx].props.awb0UnderlyingObject.dbValues[0];
                underlyingObject = plData[rowIx].props.awb0UnderlyingObject.dbValues[0];
                cellJSONObj.uid = rowRootID;
                cellJSONObj.underlyingObject = underlyingObject;
                var underlyingObjectType = plData[rowIx].props.awb0UnderlyingObjectType.dbValue;
                var vm3QualifyProductLine = appCtxService.getCtx("vmQualifyProductLine");

                if (vm3QualifyProductLine.indexOf(underlyingObjectType) > -1) {
                    cellJSONObj.enableCellEditOnFocus = false;
                    cellJSONObj.enableCellEdit = false;
                    cellJSONObj.isModule = true;
                } else {
                    cellJSONObj.enableCellEditOnFocus = true;
                    cellJSONObj.enableCellEdit = true;
                    cellJSONObj.isSubstitute = false;
                    cellJSONObj.isModule = false;
                }

                rowExSubstitute++;
            } else {
                rowRootID = rowObjFromPL.uid;
                underlyingObject = rowObjFromPL.uid;
                cellJSONObj.uid = rowRootID;
                cellJSONObj.underlyingObject = underlyingObject;
                cellJSONObj.enableCellEditOnFocus = true;
                cellJSONObj.enableCellEdit = true;
                cellJSONObj.isSubstitute = true;
                cellJSONObj.isModule = false;
            }


            eventBus.publish('VM.PlData', rowObjFromPL)

            for (var colIx = 0; colIx < headerResponse.length; colIx++) {
                var props = headerResponse[colIx].props.object_string;
                if (!_.isNull(props) && !_.isUndefined(props)) {
                    var colDString = "Product: " + headerResponse[colIx].props.awb0DisplayedName.dbValues[0];
                    var cellData = "Quantity: " + "-"
                    var toolTipStr1 = colDString + "\n" + rowDString; + "\n" + cellData;
                    var uidS = headerResponse[colIx].props.awb0UnderlyingObject.dbValues[0];
                    var occIDS = headerResponse[colIx].uid;
                    var foundRowObj = false;
                    var newCellObject = {};
                    newCellObject.underlyingObject = underlyingObject;
                    newCellObject.parentUid = headerResponse[colIx].uid;
                    newCellObject.headerRes = headerResponse[colIx];
                    newCellObject.info = toolTipStr1;


                    cellJSONObj[uidS] = newCellObject;

                    var headerOccID = headerResponse[colIx].uid;

                    var skuOccData = getIndexForHeaderOcc(skuData, headerOccID);
                    validateValuesMap[occIDS] = skuOccData;
                    validateValuesMapForFilter[occIDS] = headerResponse[colIx];
                    for (var skuOccIx = 0; skuOccIx < skuOccData.length; skuOccIx++) {
                        var cellRootID = skuOccData[skuOccIx].occurrence.props.awb0UnderlyingObject.dbValues[0];
                        var cellData1 = "Quantity: " + skuOccData[skuOccIx].occurrence.props[propertyNames].dbValues[0];
                        var toolTipStr = toolTipStr1 + '\n' + cellData1;

                        if (rowObjFromPL.type != "Awb0DesignElement" && rowObjFromPL.type != "Awb0PartElement") {
                            if(!_.isNull(skuOccData[skuOccIx].occurrence.props.vm3_substitute_list)) {
                                var subslistLen = skuOccData[skuOccIx].occurrence.props.vm3_substitute_list.dbValues.length;
                                if (subslistLen > 0) {
                                    for (var ix = 0; ix < subslistLen; ix++) {
                                        var subsitemUID = skuOccData[skuOccIx].occurrence.props.vm3_substitute_list.dbValues[ix];
                                        var rowsubsUID = null;
                                        if (rowObjFromPL.props.items_tag) {
                                            rowsubsUID = rowObjFromPL.props.items_tag.dbValue;
                                        }
                                        if (subsitemUID === rowsubsUID) {
                                            var odlCellObject = {};
                                            odlCellObject.isChecked = true;
                                            cellJSONObj[uidS] = odlCellObject;
                                            odlCellObject.cellOldData = skuOccData[skuOccIx];
                                            odlCellObject.headerRes = headerResponse[colIx];
                                            odlCellObject.rowSubstitute = rowObjFromPL;
                                            odlCellObject.underlyingObject = underlyingObject;
                                            odlCellObject.parentUid = headerResponse[colIx].uid;
                                            odlCellObject.substituteValue = "S";
                                            odlCellObject.info = toolTipStr;
                                            foundRowObj = true;
                                            break;
                                        }

                                    }
                                }
                            }   
                        }
                        if (rowRootID == cellRootID) {

                            // sync substitutes
                            syncSubstitutesForPLSKUs(rowObjFromPL, skuOccData[skuOccIx].occurrence);
                            archetypeIdOFTable1Data[rowRootID] = cellRootID;
                            var odlCellObject = {};
                            odlCellObject.cellOldData = skuOccData[skuOccIx];
                            odlCellObject.headerRes = headerResponse[colIx];
                            if (!_.isUndefined(plData[rowIx].props.awb0PendingAction)) {
                                plData[rowIx].props.awb0PendingAction.dbValue = 5;
                            }

                            odlCellObject.info = toolTipStr;
                            odlCellObject.ccValue = skuOccData[skuOccIx].occurrence.props[propertyNames].dbValues[0];

                            cellJSONObj[uidS] = odlCellObject;
                            foundRowObj = true;
                            break;
                        }
                    }
                    if (rowObjFromPL.type != "Awb0DesignElement" && rowObjFromPL.type != "Awb0PartElement") {
                        if (!foundRowObj) {
                            var odlCellObject = {};
                            odlCellObject.isChecked = false;
                            cellJSONObj[uidS] = odlCellObject;
                            odlCellObject.cellOldData = skuOccData[skuOccIx];
                            odlCellObject.headerRes = headerResponse[colIx];
                            odlCellObject.rowSubstitute = rowObjFromPL;
                            odlCellObject.info = toolTipStr;
                            odlCellObject.underlyingObject = underlyingObject;
                            odlCellObject.parentUid = headerResponse[colIx].uid;
                        }
                    }
                }
            }

            cellObjects[table2CellIx++] = cellJSONObj;

            //cellObjects.push(cellJSONObj);
        }
    }
    var cellObjLen = cellObjects.length;
    if (cellObjLen > table2CellIx) {
        cellObjects.splice(table2CellIx, cellObjLen - 1);
    }
    if (plData?.length === 0 || plData === null) {
        cellObjects = [];
    }

    appCtxService.updatePartialCtx("VMRowLength", rowExSubstitute);
    return cellObjects;
};

var getIndexForHeaderOcc = function (skuData, headerOccID) {
    for (var skuDataIx = 0; skuDataIx < skuData.length; skuDataIx++) {
        var skuOccData = skuData[skuDataIx];
        for (var skuOccIx = 0; skuOccIx < skuOccData.length; skuOccIx++) {
            var skuOccIns = skuOccData[skuOccIx];
            var skuOccInsID = skuOccIns.occurrence.props.awb0Parent.dbValues[0];
            if (headerOccID == skuOccInsID) {
                return skuOccData;
            }
        }
    }
    return [];
}

var syncSubstitutesForPLSKUs = function (row, col) {

    var rowSubsListUIDs = [];
    rowSubsListUIDs = row.props.vm3_substitute_list.dbValues;
    var colSubsListUIDs = [];
    colSubsListUIDs = col.props.vm3_substitute_list.dbValues;
    var substitute = {};
    var deltaSubstitutes = [];
    if (colSubsListUIDs.length > 0) {
        for (var ix = 0; ix < colSubsListUIDs.length; ix++) {
            var subsUID = colSubsListUIDs[ix];
            if (rowSubsListUIDs.length >= 0 && subsUID != "") {
                if (!rowSubsListUIDs.includes(subsUID)) {
                    var oUidObject = soa_kernel_clientDataModel.getObject(subsUID);
                    substitute = {};
                    substitute.type = oUidObject.type;
                    substitute.uid = oUidObject.uid;

                    deltaSubstitutes.push(substitute);
                }
            }
        }
    }

    if (deltaSubstitutes.length > 0) {
        var vmos = [];
        vmos.push(row.uid);
        console.log("delta substitutes in add substitutes uid" + row.uid);
        console.log("delta substitutes in add substitutes type" + row.type);
        var propNames = ["vm3_substitute_list"];
        let inputs = [
            {
                objs: vmos,
                propertyNames: propNames,
                isPessimisticLock: false
            }
        ]
        soa_dataManagementService.loadViewModelForEditing2(inputs).then(function (response) {
            var inputJSON = {
                "inputData": {
                    "element": {
                        "type": row.type,
                        "uid": row.uid
                    },
                    "substitutesToBeAdded": deltaSubstitutes
                }
            };
            return soa_kernel_soaService.post('Internal-ActiveWorkspaceBom-2018-05-OccurrenceManagement', 'addSubstitutes', inputJSON)
                .then(function (response) { });
        });
    }

}
export let validateForHeader = function () {
    return validateValuesMap;
}

export let startEditVariantMatrix = function () {

    //TBD angular.element(document.getElementById('toggleEdit')).scope().toggleEdit();
    var prefrence = appCtxService.getCtx("preferences");
    prefrence.VM_Enable_Custom_Command["0"] = 'false';
    eventBus.publish("VariantMatrix.reserverObjectsForEdit");

}

export let getTable2BodyData = function () {
    return cellObjects;
};

export let validateVariantTableData = function () {
    var cmpMap = {};
    var valFailure = 0;
    let cellProperty = vmPrepareDataService.getDataSource().getcellProperty();
    Object.keys(validateValuesMap).forEach(function (key) {
        var comapareKey = key;
        var comapreValue = validateValuesMap[key];
        var similarData = comapareSimilarValuesInSkus(comapareKey, comapreValue, cellProperty);
        if (similarData.length > 0) {
            cmpMap[comapareKey] = similarData;
            valFailure++;
            let productOccurence = soa_kernel_clientDataModel.getObject(comapareKey);
            let underlyingUid = productOccurence.props["awb0UnderlyingObject"].dbValues[0];
            var headerCellElements = $(".".concat(underlyingUid));
            for (let k = 0; k < headerCellElements.length; k++) {
                headerCellElements[k].classList.add("validation-failed-column");
            }
        }
    });
    eventBus.publish('cdm.failedobject', {
        cmpMap: cmpMap
    });

    var buttonsArr = [];
    var button = {};
    var okText = getLocalizedMessage("VMOk");
    button.addClass = "btn btn-notify", button.text = okText, button.onClick = function ($noty) {
        $noty.close();
    }, buttonsArr.push(button)
    if (valFailure > 0) {

        var errMsg1 = getLocalizedMessage("VMValidateMsg1");
        var errMsg2 = getLocalizedMessage("VMValidateMsg2");


        notyService.showWarning(errMsg1 + valFailure + errMsg2, buttonsArr)
    } else {
        var errMsg = getLocalizedMessage("VMNoValidateMsg");
        notyService.showWarning(errMsg, buttonsArr)
    }

}

export let hideUnusedRow = function () {
    hideRow = [];
        if (appCtxService.getCtx("hideAndShow")) {
            appCtxService.updatePartialCtx("hideAndShow", false);
        } else {
            appCtxService.updatePartialCtx("hideAndShow", true);
        }

        for (var awTable = 0; awTable < table1dataForHide.length; awTable++) {
            var flag = 0;
            var rowObj = table1dataForHide[awTable];
            if (rowObj.type !== "Awb0DesignElement") {
                var rowToBehide = {};
                rowToBehide.id = table1dataForHide[awTable].cellHeader2;
                rowToBehide.name = table1dataForHide[awTable].cellHeader1;
                rowToBehide.uid = table1dataForHide[awTable].uid;
                hideRow.push(rowToBehide);
            } else {
                Object.keys(archetypeIdOFTable1Data).forEach(function(key) {
                    if (key === table1dataForHide[awTable].props.awb0UnderlyingObject.dbValues[0]) {
                        flag = 1;
                    }
                })
                if (flag === 0) {
                    var rowToBehide = {};
                    rowToBehide.id = table1dataForHide[awTable].props.awb0ArchetypeId.dbValues[0];
                    rowToBehide.name = table1dataForHide[awTable].cellHeader1;
                    rowToBehide.uid = table1dataForHide[awTable].uid;
                    hideRow.push(rowToBehide);
                }
            }


        }
        eventBus.publish("hideRow.success");
}

let getLocalizedMessage = function (key) {
    var resource = app.getBaseUrlPath() + '/i18n/variantMatrixMessages';
    var localTextBundle = localeService.getLoadedText(resource);
    return localTextBundle[key];
}

let comapareSimilarValuesInSkus = function (comapareKey, comapreValue, cellProperty) {
    var similarSkusObject = [];
    Object.keys(validateValuesMap).forEach(function (key) {

        var cmpValue = validateValuesMap[key];
        if (comapareKey === key) {
            //don't do anything
        } else {
            var len1 = comapreValue.length;
            var len2 = cmpValue.length;
            if (len1 !== len2) {
                //console.log("do no comapre");
            } else if (len1 == 0 && len2 == 0) {
                //console.log("no data is available");
            } else {
                var count = 0;
                for (var fi = 0; fi < len1; fi++) {
                    for (var si = 0; si < len2; si++) {
                        if ((comapreValue[fi].occurrence.props.awb0ArchetypeId.dbValues[0] === cmpValue[si].occurrence.props.awb0ArchetypeId.dbValues[0]) && (comapreValue[fi].occurrence.props[cellProperty].dbValues[0] === cmpValue[si].occurrence.props[cellProperty].dbValues[0])) {
                            count = count + 1;
                        }
                    }

                }
                if (count === len1) {
                    similarSkusObject.push(key);
                }
            }
        }
    })
    return similarSkusObject;
}
export let unUsedRowData = function() {
    return hideRow;
}

export let setUnUsedRowData = function(rows) {
    hideRow = rows;
}

export let getHeaderValues = function() {
    return validateValuesMapForFilter;
}

eventBus.subscribe("filterTableData.success", function(data) {
    hideRow = data;
});

export default exports = {
    updateData,
    validateForHeader,
    getTable2BodyData,
    validateVariantTableData,
    hideUnusedRow,
    unUsedRowData,
    setUnUsedRowData,
    getHeaderValues
};