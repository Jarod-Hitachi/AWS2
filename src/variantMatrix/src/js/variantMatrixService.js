/**
 * @module js/variantMatrixService
 */

import _appCtxSvc from 'js/appCtxService';
import eventBus from 'js/eventBus';
import _msgSvc from 'js/messagingService';
import occmgmtGetSvc from 'js/aceGetService';
import uwPropertyService from 'js/uwPropertyService';
import vmPrepareDataService from 'js/variantMatrixPrepareDataService';
import variantMatrixTable2DataService from 'js/variantMatrixTable2DataService';
import variantMatrixTable2HeaderService from 'js/variantMatrixTable2HeaderService';
import _vmoSVC from 'js/viewModelObjectService';
import _ from 'lodash';
import cdm from 'soa/kernel/clientDataModel';
import policySvc from 'soa/kernel/propertyPolicyService';
import _soaSvc from 'soa/kernel/soaService';

var exports = {};
let _unusedQtyVMO = [];

/**
 * Get Product Context.
 *
 * @param {Object} data - Input data object from the view model.
 * @return {object} - Product Context.
 */
export function getProduct() {
    let product = {
        type: 'ItemRevision',
        uid: 'zQEAcT524yKvKD'
    };

    return product;
}


/**
 *  returning product context
 * @returns {object} product context asdf
 */
function getProductContext() {

    return {
        "uid": "SR::N::Awb0ProductContextInfo..P:zQEAcT524yKvKD,GR:true,PA:1,SS:1,EXP:0,,,AWBCB",
        "type": "Awb0ProductContextInfo"
    };
};



/**
 * This functions prepares input for fetching the occurrences of variants by getting its childOccurences
 * @param {Array} headerOccs  header occurrences
 * @returns {Object} response  response from getChildOccrrences SOA
 */
export let getChildOccs = async function (headerOccs) {
    var productContext = getProductContext();
    var inputJSON = {
        "input": [{
            "parentOccurrences": headerOccs,
            "inputCtxt": {
                "productContext": {
                    "uid": productContext.uid,
                    "type": productContext.type
                },
                "pageSize": 3000,
                "configuration": {

                    "unitNo": -1,
                    "revisionRule": {
                        "uid": "AAAAAAAAAAAA",
                        "type": "RevisionRule"
                    }
                },
            },
            "firstLevelOnly": true,
            "startFreshNavigation": true
        }]
    };

    return await _soaSvc.postUnchecked('Internal-ActiveWorkspaceBom-2012-10-OccurrenceManagement', 'getChildOccurrences', inputJSON);

};


export let loadChildOccs = async function (headerOccs, columns) {

    var childOccs = [];
    for (var ix = 0; ix < headerOccs.length; ix++) {
        var basicMO = {
            uid: headerOccs[ix].occurrenceId,
            type: "Awb0DesignElement"
        }
        childOccs.push(basicMO);

    }

    // response object from getChildOccurrences
    var response = await getChildOccs(childOccs, columns);

    var resultSet = [];
    var allChildOccurrences = [];
    var underlyingToOccMap = {};
    var editableOccs = [];
    var childOccResponse = response.output[0].childOccInfos;
    for (var ix = 0; ix < childOccResponse.length; ix++) {
        var parent = childOccResponse[ix].parent;

        // The parent Occurence info
        var parentUid = parent.uid;
        var parentMO = cdm.getObject(parent.uid);
        underlyingToOccMap[parent.uid] = [];

        var children = childOccResponse[ix].childOccurrences;
        for (var iy = 0; iy < children.length; iy++) {
            var childOccUid = children[iy].occurrence.uid;

            var childMO = cdm.getObject(childOccUid);

            // Creating a list of all second level occurrences
            allChildOccurrences.push(childMO);
            var childUnderlyingObject = cdm.getObject(childMO.props.awb0UnderlyingObject.dbValues[0]);

            // Creating a map of object with key being the child occurrences and value being its parent occ
            var mappingInfo = {};
            mappingInfo[childOccUid] = parentUid;
            // Creating another  map of object with key being the underlying object of child occurrences and value the array of map created above. 
            //There would be multiple occurences for an underlying object, henace an array of its mapping with parent occ. This map is used in editing functionalities of matrix
            if (underlyingToOccMap[childUnderlyingObject.uid]) {

                underlyingToOccMap[childUnderlyingObject.uid].push(mappingInfo);
            } else {
                underlyingToOccMap[childUnderlyingObject.uid] = [mappingInfo];
            }


            // Here we will create unique rows of underlying object and keep adding the prop of header
            let isAssemblyPresent = _.find(resultSet, function (obj) {
                return obj.uid === childMO.props.awb0UnderlyingObject.dbValues[0];
            });

            if (isAssemblyPresent) {
                // Modify the ViewModel if assembly is present
                var existingVmRow = _.find(resultSet, {
                    uid: childMO.props.awb0UnderlyingObject.dbValues[0]
                });

                // Example: add new prop to existing row
                existingVmRow.props[parentMO.uid] = {
                    type: 'STRING',
                    hasLov: false,
                    propertyName: parentMO.uid,
                    propertyDisplayName: parentMO.props.object_string.dbValues[0],
                    isEnabled: true,
                    isArray: false,
                    value: childMO.props.awb0Sequence.dbValues[0],
                    uiValue: childMO.props.awb0Sequence.uiValues[0],
                    dbValue: childMO.props.awb0Sequence.dbValues[0]
                };
            } else {
                var vmRow = _vmoSVC.createViewModelObject(childUnderlyingObject);


                vmRow.props[parentMO.uid] = {
                    type: 'STRING',
                    hasLov: false,
                    propertyName: parentMO.uid,
                    propertyDisplayName: parentMO.props.object_string.dbValues[0],
                    isEnabled: true,
                    isArray: false,
                    value: childMO.props.awb0Sequence.dbValues[0],
                    uiValue: childMO.props.awb0Sequence.uiValues[0],
                    dbValue: childMO.props.awb0Sequence.dbValues[0]
                };
                resultSet.push(vmRow);
            }
            editableOccs = _.concat(childOccs, allChildOccurrences);
        }

    }

    // Add empty cells for headers not containing any occurrences
    _.forEach(_.values(resultSet), (vmo) => {

        _.forEach(_.values(columns), (col) => {
            if (!_.has(vmo.props, col.name)) {

                vmo.props[col.name] = {
                    type: 'STRING',
                    hasLov: false,
                    propertyName: col.name,
                    propertyDisplayName: col.displayName,
                    isEnabled: true,
                    isArray: false,
                    value: null,
                    uiValue: "",
                    dbValue: ""
                };
            }
        });
    });
    return {
        "columns": columns,
        "response": resultSet,
        "allChildOccurrences": allChildOccurrences,
        "underlyingToOccMap": underlyingToOccMap,
        "editableOccs": editableOccs
    };

};

export let getOccurrences = async function () {

    var soaInput = occmgmtGetSvc.getDefaultSoaInput();
    var inputData = soaInput.inputData;
    inputData.product = getProduct();


    inputData.config.productContext = getProductContext();

    inputData.parentElement = "SR::N::Awb0DesignElement..BOMLine..7.u2piY1vJ8qskzA.zlMAqQp44yKvKD..DlAAcT524yKvKD..17..,,AWBCB";

    var policyDef = {
        types: [{
            name: 'Awb0Element',
            properties: [{
                name: 'awb0Sequence'
            },
            {
                name: 'awb0UnderlyingObject',
                "modifiers": [{
                    "name": "withProperties",
                    "Value": "true"
                }]
            }
            ]
        }]
    };
    var policyId = policySvc.register(policyDef);

    var requestPref = {
        "displayMode": ["Tree"],
        "savedSessionMode": ["ignore"],
        "calculateFilters": ["false"],
        "viewType": [""],
        "startFreshNavigation": ["true"],
        "defaultClientScopeUri": ["Awb0OccurrenceManagement"]
    };
    inputData.requestPref = requestPref;

    return await _soaSvc.postUnchecked('Internal-ActiveWorkspaceBom-2022-06-OccurrenceManagement', 'getOccurrences4', soaInput);

};

const createColumnInfo = function (name, displayName, width, enableColumnMenu) {
    return {
        name: name,
        displayName: displayName,
        width: width,
        enableColumnMoving: false,
        enableColumnMenu: enableColumnMenu,
        isFilteringEnabled: false,
        enableSorting: false,
        enableColumnResizing: true,
        dataType: "INTEGER",
        cellRenderers: [subStituteCellRender]
    };
};

/**
 * Table Command Cell Renderer for VM Matrix
 */
let subStituteCellRender = {
    action: function (column, vmo) {
        let checkbox = document.createElement('input');
        checkbox.type = "checkbox";
        checkbox.name = vmo.uid;
        checkbox.value = "value";
        checkbox.id = vmo.uid;
        checkbox.checked = vmo.props[column.name].dbValue[0];
        checkbox.disabled = !vmo.props[column.name].isEnabled;
        const prevValue = vmo.props[column.name].dbValue[0];
        checkbox.addEventListener('change', (event) => {
            if (event.currentTarget.checked) {
                vmo.props[column.name].dbValue[0] = true;
                vmo.props[ column.name ].dirty = prevValue != true;
                vmo.props[ column.name ].valueUpdated = prevValue != true;
                vmo.props[ column.name ].displayValueUpdated = prevValue != true;

            } else {
                vmo.props[column.name].dbValue[0] = false;
                vmo.props[ column.name ].dirty = prevValue != false;
                vmo.props[ column.name ].valueUpdated = prevValue != false;
                vmo.props[ column.name ].displayValueUpdated = prevValue != false;
            }
        })
        let cellContent = document.createElement('div');
        cellContent.classList.add("vm3-substitute-checbox");
        if(prevValue) {
            let subSpan = document.createElement('span');
            subSpan.innerHTML = "S";
            cellContent.appendChild(subSpan);
        }
        eventBus.subscribe("vmTableDataProvider.editInProgress", function (eventData) {
            if(eventData === true) {
                if (cellContent.hasChildNodes()) {
                    cellContent.removeChild(cellContent.children[0]);
                  }
                cellContent.appendChild(checkbox);
            } else {
                if (cellContent.hasChildNodes()) {
                    cellContent.removeChild(cellContent.children[0]);
                  }
                vmo.props[column.name].dbValue[0] = prevValue;
                vmo.props[ column.name ].dirty = false;
                vmo.props[ column.name ].valueUpdated = false;
                vmo.props[ column.name ].displayValueUpdated = false;
            }
            
        })
        return cellContent;
    },
    condition: function (column, vmo) {
        return vmo.props[column.name] && vmo.props[column.name].type === "BOOLEAN";
    }
};

/**
 * Loads columns
 *
 * @param {Object} data - data
 * @param {Object} dataProvider - data provider
 * @return {AwTableColumnInfoArray} An array of columns related to the row data created by this service.
 */
export let loadColumns = function (data) {
    var columns = variantMatrixTable2HeaderService.getTable2HearderInfo();
    let tableColumns = [];
    columns.forEach(col => {
        tableColumns.push(createColumnInfo(col.field, col.displayName, 50, true));
    });
    return columns;
};


export let loadMatrixData = async function (dataProvider) {

    var displayData = variantMatrixTable2DataService.getTable2BodyData();
    var columns = variantMatrixTable2HeaderService.getTable2HearderInfo();
    let table1VMOs = vmPrepareDataService.getDataSource().getPLData();//pldata.tableLoadResult.childNodes;
    let cellProperty = vmPrepareDataService.getDataSource().getcellProperty();

    let table2VMOs = [];
    let tableColumns = [];
    _unusedQtyVMO = [];

    let prevNonSubstitute;
    for (let index = 0; index < table1VMOs.length; index++) {
        const element = displayData[index];
        let vmo = _vmoSVC.constructViewModelObjectFromModelObject(table1VMOs[index], null);
        vmo.props = {};
        vmo.underlyingUid = element.uid;
        let unusedQtyCount = 0
        if (!element.isSubstitute) {
            prevNonSubstitute = { ...vmo };
        }
        columns.forEach(col => {
            if (!element.isSubstitute) { // for parts
                if (null != element[col.field] && null != element[col.field].cellOldData) {
                    let qtyProp = element[col.field].cellOldData.occurrence.props[cellProperty];
                    vmo.props[col.field] = uwPropertyService.createViewModelProperty(col.field, col.displayName, "STRING", qtyProp.dbValues, qtyProp.uiValues);
                } else {
                    vmo.props[col.field] = uwPropertyService.createViewModelProperty(col.field, col.displayName, "STRING");
                    unusedQtyCount++
                }
                if (!col.colObj.props.is_modifiable.dbValues[0] === '1' || col.colObj.props.awb0ArchetypeRevRelStatus.dbValues.length > 0 || !element.enableCellEdit) {
                    uwPropertyService.setIsEditable(vmo.props[col.field], false);
                    vmo.props[col.field].editable = false
                    vmo.props[col.field].isPropertyModifiable = false;
                } else {
                    uwPropertyService.setIsEditable(vmo.props[col.field], true);
                }
            } else { // for substitute
                let propValue = element[col.field].isChecked ? "True" : "";
                vmo.props[col.field] = uwPropertyService.createViewModelProperty(col.field, col.displayName, "BOOLEAN", [propValue], [propValue]);
                vmo.props[col.field].renderingHint = "checkBox";
                vmo.isSubstitute = true;
                vmo.parentForSubstitute = prevNonSubstitute;
                uwPropertyService.setIsEditable(vmo.props[col.field], false);
                vmo.props[col.field].editable = false
                vmo.props[col.field].isPropertyModifiable = false;
                if (!prevNonSubstitute.props[col.field].dbValue) {
                    uwPropertyService.setIsEnabled(vmo.props[col.field], false);
                } else {
                    uwPropertyService.setIsEnabled(vmo.props[col.field], true);
                }

            }



        });
        if (unusedQtyCount == columns.length) {
            _unusedQtyVMO.push(vmo);
        }
        table2VMOs.push(vmo);
    }

    columns.forEach(col => {
        tableColumns.push(createColumnInfo(col.field, col.displayName, 50, true));
    });

    vmPrepareDataService.getDataSource().setMatrixDataProvider(dataProvider);
    
    return {
        allChildOccurrence: table2VMOs,
        columns: tableColumns,
        response: table2VMOs
    }

};

let getOccurenceElementFromMatrixTable = function(vmo, columnName) {
    var tableBodyData = variantMatrixTable2DataService.getTable2BodyData();
    let cellOldData = tableBodyData.find(function (eachValue) {
        return eachValue.uid === vmo.underlyingUid;
    })[columnName].cellOldData;
    return cellOldData? cellOldData.occurrence: null;
}

export let loadTableInEditMode = function (data) {
    var dataSource = vmPrepareDataService.getDataSource();
    dataSource.setMatrixDataProvider(data.dataProviders.vmTableDataProvider);
};

export let prepareDataForSaveOperation = function (data) {
    var loadedVMOs = data.dataProviders.vmTableDataProvider.viewModelCollection.loadedVMObjects;
    var tableBodyData = variantMatrixTable2DataService.getTable2BodyData();
    let liveThreads = 0;
    var occToCreate = {};
    var occToDelete = [];
    var occToUpdate = {};
    let subToAdd = {};
    let subToRemove = {};

    _.forEach(loadedVMOs, (vmo) => {
        _.forEach(_.values(data.columns), (col) => {

            var prop = vmo.props[col.name];
            if ((prop.valueUpdated) || (prop.dirty != undefined && prop.dirty)) {
                let cellOldData = tableBodyData.find(function (eachValue) {
                    return eachValue.uid === vmo.underlyingUid;
                })[col.name].cellOldData;
                let occ = cellOldData ? cellOldData.occurrence : { uid: null };
                //case of adding substitutes
                if(prop.type == "BOOLEAN" && prop.dbValue[0] === true) {
                    let parentElement = getOccurenceElementFromMatrixTable(vmo.parentForSubstitute, col.name);
                    if(!parentElement)
                    return
                    if (subToAdd[parentElement.uid]) {
                        subToAdd[parentElement.uid].push(vmo);
                    } else {
                        subToAdd[parentElement.uid] = [vmo];
                    }
                } 
                //case of removing substitutes
                else if(prop.type == "BOOLEAN" && prop.dbValue[0] === false) {
                    let parentElement = getOccurenceElementFromMatrixTable(vmo.parentForSubstitute, col.name);
                    if(!parentElement)
                    return
                    if (subToRemove[parentElement.uid]) {
                        subToRemove[parentElement.uid].push(vmo);
                    } else {
                        subToRemove[parentElement.uid] = [vmo];
                    }
                } 
                // The case of removing occurences
                else if (occ.uid && prop.newDisplayValues[0] === "") {
                    let occ = tableBodyData.find(function (eachValue) {
                        return eachValue.uid === vmo.underlyingUid;
                    })[col.name].cellOldData.occurrence;
                    occToDelete.push(occ);
                }
                // The case of modifying the existing occurence
                else if (occ.uid && prop.newDisplayValues[0] !== "") {


                    if (occToUpdate[occ]) {
                        occToUpdate[occ.uid].push(prop.newDisplayValues[0]);
                    } else {
                        occToUpdate[occ.uid] = prop.newDisplayValues;
                    }
                    console.log("occToUpdate -: ", occToUpdate);

                }
                // The case of adding new occurence to variant
                else if (!occ.uid && prop.newDisplayValues[0] !== "") {
                    //var underlyingObject = cdm.getObject(vmo.uid);
                    if (occToCreate[col.name]) {
                        occToCreate[col.name].push(vmo);
                    } else {
                        occToCreate[col.name] = [vmo];
                    }
                }


            }
        });
    });
    liveThreads = parseInt(Object.keys(subToAdd).length) + parseInt(Object.keys(subToRemove).length) + parseInt(Object.keys(occToCreate).length) + parseInt(Object.keys(occToUpdate).length > 0 ? 1 : 0) + parseInt(occToDelete.length > 0 ? 1 : 0);
    var dataSource = vmPrepareDataService.getDataSource();
    dataSource.setNoOfServerThreadsInitiated(liveThreads);
    dataSource.setEditInProgress(false);

    return {
        "occToCreate": occToCreate,
        "occToDelete": occToDelete,
        "occToUpdate": occToUpdate,
        "subToAdd": subToAdd,
        "subToRemove":subToRemove
    }
};
export let addOrRemoveSubstitutes = async (substitutes, method) => {
    if (Object.keys(substitutes).length == 0) 
        return;
    _.forOwn(substitutes, function (value, key) {
        let parentElement = cdm.getObject(key);
        if(!parentElement) 
            return;
        let soaInput = {};
        soaInput.inputData = {};
        soaInput.inputData.element = {};
        soaInput.inputData.element.uid = parentElement.uid;
        soaInput.inputData.element.type = parentElement.type;
        if(method === "addSubstitutes") {
            soaInput.inputData.substitutesToBeAdded = value;
        } else {
            soaInput.inputData.substitutesToBeRemoved = value;
        }
        
        _soaSvc.postUnchecked("Internal-ActiveWorkspaceBom-2018-05-OccurrenceManagement", method,
        soaInput).then(function(response) {

        if (response.plain) {
            eventBus.publish("variantMatrix.saveCompleted", response);
        }

        if (response.partialErrors) {
            var saveErr = response.partialErrors[0].errorValues[0];
            eventBus.publish("VariantMatrix.SaveError", saveErr);
            eventBus.publish("variantMatrix.saveCompleted", response);
        }
    });
    });

}

export let addNewOccurrences = async function (occToCreate) {
    if (Object.keys(occToCreate).length > 0) {
        let occToUpdate = {};
        var productContext = _appCtxSvc.getCtx("occmgmtContext");

        _.forOwn(occToCreate, function (value, key) {

            var headerMo = variantMatrixTable2HeaderService.getTable2HearderInfo().find(obj => {
                return obj.field === key
            }).colObj; //cdm.getObject(key);
            let objsToBeAddedArr = [];
            value.forEach(element => {
                objsToBeAddedArr.push(cdm.getObject(element.underlyingUid));      
            });
            var soaInput = {
                input: {
                    objectsToBeAdded: objsToBeAddedArr,
                    parentElement: {
                        type: headerMo.type,
                        uid: headerMo.uid
                    },
                    inputCtxt: {
                        productContext: {
                            uid: productContext.currentState.pci_uid,
                            type: "Awb0ProductContextInfo"

                        }
                    },
                    addObjectIntent: '',
                    fetchPagedOccurrences: true,
                    requestPref: { displayMode: ["Tree"] },
                    numberOfElements: 1,
                    createInputs: []
                }
            };
            console.log("soaInput", soaInput);

            return _soaSvc.postUnchecked('Internal-ActiveWorkspaceBom-2021-06-OccurrenceManagement', 'addObject3', soaInput).then(
                function (response) {
                    // Handle partial errors
                    if (response.partialErrors || response.ServiceData && response.ServiceData.partialErrors) {
                        showErrorMsg({ "msg": "Add Operation Failed", "soaResponse": response });
                    } else {
                        response.selectedNewElementInfo.newElements.forEach(element => {
                            let tableVMO = value.find(function (eachValue) {
                                return eachValue.underlyingUid === element.props.awb0UnderlyingObject.dbValues[0];
                            });
                            occToUpdate[element.uid] = tableVMO.props[key].newDisplayValues;
                        });
                        exports.modifyExistingOccurrences(occToUpdate);

                    }

                });

        });
    }

};

export let getRemoveElements2Input = function (occToDelete) {

    let input = [];
    var productContext = _appCtxSvc.getCtx("occmgmtContext");
    for (let index = 0; index < occToDelete.length; index++) {

        let removeElement2Input = {
            element: {
                uid: occToDelete[index].uid,
                type: occToDelete[index].type
            },
            productContextInfo: {
                uid: productContext.currentState.pci_uid,
                type: "Awb0ProductContextInfo"
            }
        };
        input.push(removeElement2Input);
    }
    return input;

};

export let modifyExistingOccurrences = async function (occToModify) {
    let cellProperty = vmPrepareDataService.getDataSource().getcellProperty();
    if (Object.keys(occToModify).length > 0) {
        var soaInput = {
            "inputs": []
        };
        _.forOwn(occToModify, function (value, key) {
            var element = cdm.getObject(key);
            soaInput.inputs.push({
                "obj": {
                    "uid": element.uid,
                    "type": element.type
                },
                "viewModelProperties": [{
                    "propertyName": cellProperty,
                    "dbValues": value,
                    "uiValues": value,
                    "intermediateObjectUids": [],
                    "srcObjLsd": dateTo_GMTString(new Date()),
                    "isModifiable": true
                }],
                "isPessimisticLock": false,
                "workflowData": {}
            });
        });

        console.log("soaInput -: ", soaInput);

        return _soaSvc.postUnchecked("Internal-AWS2-2018-05-DataManagement", "saveViewModelEditAndSubmitWorkflow2", soaInput).then(
            function (response) {

                console.log("response -: ", response);
                if (response.partialErrors || response.ServiceData && response.ServiceData.partialErrors) {
                    showErrorMsg({
                        "msg": "Edit Operation Failed",
                        "soaResponse": response
                    });
                }
                eventBus.publish("variantMatrix.saveCompleted", response);
            });
    }

};

export let dateTo_GMTString = function (date) {
    date = typeof date === 'number' || typeof date === 'string' ? new Date(date) : date;
    var MM = date.getMonth() + 1;
    MM = MM < 10 ? '0' + MM : MM;
    var dd = date.getDate();
    dd = dd < 10 ? '0' + dd : dd;
    let hh = date.getHours();
    hh = hh < 10 ? '0' + hh : hh;
    var mm = date.getMinutes();
    mm = mm < 10 ? '0' + mm : mm;
    var ss = date.getSeconds();
    ss = ss < 10 ? '0' + ss : ss;
    return date.getFullYear() + '-' + MM + '-' + dd + 'T' + hh + ':' + mm + ':' + ss + date.toString().slice(28, 33);
};


/**
 * notify partial errors and exceptions from SOA calls
 * @param {object} eventData soa response
 */
export let showErrorMsg = function (eventData) {

    if (eventData.soaResponse && eventData.soaResponse.ServiceData && eventData.soaResponse.ServiceData.partialErrors) {
        // flatten all errors from partialErrors
        var serverErrMsg =
            eventData.soaResponse.ServiceData.partialErrors
                .flatMap(partialError => partialError.errorValues.flatMap(errorValue => errorValue.message)) // flatten the errors
                .filter((errorValue, index, arr) => arr.indexOf(errorValue) === index) // filter duplicate errors
                .reduce((combinedMsg, msg) => combinedMsg + '\n' + msg) // reduce the errors to string
        _msgSvc.showError(eventData.msg + '\n' + serverErrMsg);
    } else if (eventData.soaResponse && eventData.soaResponse.partialErrors) {
        var serverErrMsg =
            eventData.soaResponse.partialErrors
                .flatMap(partialError => partialError.errorValues.flatMap(errorValue => errorValue.message)) // flatten the errors
                .filter((errorValue, index, arr) => arr.indexOf(errorValue) === index) // filter duplicate errors
                .reduce((combinedMsg, msg) => combinedMsg + '\n' + msg) // reduce the errors to string
        _msgSvc.showError(eventData.msg + '\n' + serverErrMsg);
    } else {
        _msgSvc.showError(eventData.msg);
    }
}

let getTable1ScrollBar = () => {
    return document.querySelector('#matrixTable1 .aw-splm-tableViewport');
  
};

let getTable2ScrollBar = () => {
    return document.querySelector('#variantMatrixTable  .aw-splm-tableViewport');
};


export let registerWbsScrollEvent = () => {
    let table1ScrollBar = getTable1ScrollBar();
    let table2ScrollBar = getTable2ScrollBar();
    if (table1ScrollBar && table2ScrollBar) {
        table1ScrollBar.addEventListener('scroll', scrollWbsTab1CallbackFn);
        table2ScrollBar.addEventListener('scroll', scrollWbsTab2CallbackFn);
    }
};

/**
 * Sets the height of the variant matrix table header based on user preferences.
 * This function dynamically adjusts the height of the table header to ensure a minimum height and accommodate the user's preferred header length.
 * It also sets a CSS custom property `--matrix-header-height` that can be used to style the table header.
 * 
 * @author : Ancy Mathai
 */
export let setPreferenceBasedMatrixTableHeightAdjustments = () => {
    let preferenceBasedHeightIndex = parseFloat(_appCtxSvc.getCtx("preferences.VM_Product_Header_Length[0]"));
    let MatrixTable2Header = document.querySelector('#variantMatrixTable .aw-splm-tableHeaderRow');
    let matrixTable1Spacing = document.querySelector('.vm-table1-spacing');
    let baseHeight = parseFloat(MatrixTable2Header?.style?.height);

    if(!preferenceBasedHeightIndex) {
        preferenceBasedHeightIndex = 15;
    }

    // Dynamic height adjustment formula
    let dynamicHeight = baseHeight + Math.max(preferenceBasedHeightIndex - 10, 0) * 10;

    // Ensure a minimum height
    dynamicHeight = Math.max(dynamicHeight, baseHeight);

    let height = dynamicHeight;
    let viewport = 455;

    if (preferenceBasedHeightIndex > 10) {
        let adjustedHeight = 40 + Math.max(preferenceBasedHeightIndex - 10, 0) * 10;
        matrixTable1Spacing.style.height = `${adjustedHeight}px`;
    }

    // Set a CSS custom property
    document.documentElement.style.setProperty('--matrix-header-height', `${height}px`);

    document.documentElement.style.setProperty('--matrix-viewport', `${viewport}px`);

    // Create a style element
    let style = document.createElement('style');
    style.textContent = `
        #variantMatrixTable .aw-splm-tableHeaderRow {
            max-height: var(--matrix-header-height) !important;
            min-height: var(--matrix-header-height) !important;
            height: var(--matrix-header-height) !important;
        }
        #variantMatrixTable .aw-splm-tableViewport {
            max-height: var(--matrix-viewport) !important;
        }
    `;
    document.head.appendChild(style);

    // Force a reflow
    document.body.offsetHeight;

    // Log the heights after a short delay
    setTimeout(() => {
        let variantMatrixTable2Header = document.querySelector('#variantMatrixTable .aw-splm-tableHeaderRow');
        
        if (variantMatrixTable2Header) {
            console.log('Table 2 Header Height:', variantMatrixTable2Header.offsetHeight);
        }
    }, 100);

}

eventBus.subscribe('vmTableDataProvider.modelObjectsUpdated', function () {
    setPreferenceBasedMatrixTableHeightAdjustments();
    registerWbsScrollEvent();
});

/**
 * Callback function to scroll the Gantt based on the tree table scroll position.
 *
 * @param {object} event object containing the scroll event information
 */
let scrollWbsTab1CallbackFn = (event) => {

    let table1ScrollBar = getTable1ScrollBar();
    let table2ScrollBar = getTable2ScrollBar();
    if (table1ScrollBar && table1ScrollBar.scrollTop !== table2ScrollBar.scrollTop) {
        table2ScrollBar.scrollTop = table1ScrollBar.scrollTop;
    }
};
/**
 * Callback function to scroll the Gantt based on the tree table scroll position.
 *
 * @param {object} event object containing the scroll event information
 */
let scrollWbsTab2CallbackFn = (event) => {
    let table1ScrollBar = getTable1ScrollBar();
    let table2ScrollBar = getTable2ScrollBar();

    if (table2ScrollBar && table2ScrollBar.scrollTop !== table1ScrollBar.scrollTop) {
        table1ScrollBar.scrollTop = table2ScrollBar.scrollTop;
    }
};
export let getUnusedQtyVMO = function () {
    return _unusedQtyVMO
}  
  
export default exports = {
    loadMatrixData,
    loadColumns,
    loadTableInEditMode,
    prepareDataForSaveOperation,
    addNewOccurrences,
    getRemoveElements2Input,
    modifyExistingOccurrences,
    showErrorMsg,
    registerWbsScrollEvent,
    getUnusedQtyVMO,
    addOrRemoveSubstitutes,
    dateTo_GMTString
};

