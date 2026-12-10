/**
 * variantMatrixPrepareDataService
 * @module js/variantMatrixPrepareDataService
 */
import { getBaseUrlPath } from 'app';
import $ from 'jquery';
import _noty from 'js/NotyModule';
import appCtxSvc from 'js/appCtxService';
import AwStateService from 'js/awStateService';
import eventBus from 'js/eventBus';
import _localeSvc from 'js/localeService';
import messageService from 'js/messagingService';
import _tcVMO from 'js/tcViewModelObjectService';
import _vmDS from 'js/variantMatrixDataSourceService';
import vmCAService from 'js/variantMatrixColumnArrangeService';
import _vmT2SVC from 'js/variantMatrixTable2DataService';
import _vmT2HSVC from 'js/variantMatrixTable2HeaderService';
import _vTreeSvc from 'js/variantTreeTableService';
import _vmoSVC from 'js/viewModelObjectService';
import _ from 'lodash';
import _dms from 'soa/dataManagementService';
import cdm from 'soa/kernel/clientDataModel';
import _soaSVC from 'soa/kernel/soaService';
import _appCtxSvc from 'js/appCtxService';

var exports = {};
var saveText;
var discardText;
var okText;
var dataSource = null;
var data;
var dataSource = null;
var _$state = AwStateService.instance;
let _sortDirection;

export let initializeContext = function (contextData) {
    saveText = exports.getLocalizedMessage("VMSave");
    discardText = exports.getLocalizedMessage("VMDiscard");
    okText = exports.getLocalizedMessage("VMOk");
    data = contextData;
    var contextObj = cdm.getObject(appCtxSvc.ctx.state.params.uid);
    var cellProperty = appCtxSvc.getCtx("preferences.VM_Matrix_Cell_Attribute[0]");

    appCtxSvc.registerCtx("selectivePasteCellID", "NA");

    dataSource = _vmDS.createNewVariantMatrixDataSource({
        PLItemRevision: contextObj
    });
    dataSource.setJSONData(data);
    dataSource.setContextObj(contextObj);
    dataSource.setcellProperty(cellProperty);
    exports.registerContext();
    exports.loadOccsForPLData(data).then(function (response) {

        dataSource._setvariantMatrixPLDataProvider(response);
        dataSource.setFilterArray(response.tableLoadResult.updatedNodes);
        //SPComment
        if (appCtxSvc.getCtx("vmContext.PLDataLoaded") === undefined) {
            appCtxSvc.registerCtx("vmContext.PLDataLoaded", true);
        } else {
            appCtxSvc.updatePartialCtx("vmContext.PLDataLoaded", true);
        }
        exports.expandForSKUHolder(contextObj).then(function (response) {
            exports.doInflateSKUHolder(response);
        });

        return;
    });

};

export let getLocalizedMessage = function (key) {
    var resource = getBaseUrlPath() + '/i18n/variantMatrixMessages';
    var localTextBundle = _localeSvc.getLoadedText(resource);
    return localTextBundle[key];
};

export let registerContext = function () {

    if (_$state.params["uid"]) {

        var parentSelectedVMO = _vmoSVC.createViewModelObject(_$state.params["uid"], "EDIT");
        appCtxSvc.registerCtx('prevSelected', parentSelectedVMO);

    }
    appCtxSvc.registerCtx('hideAndShow', true);
    appCtxSvc.registerCtx('sorting', true);
    appCtxSvc.registerCtx('closePanel', true);
    appCtxSvc.registerCtx("vmControlsHideCommand", true);

    var inputJSON = {
        keys: ["Vm3QualifyModule","Vm3QualifyProductLine"]
    };

    _soaSVC.post('BusinessModeler-2011-06-Constants', 'getGlobalConstantValues2', inputJSON)
        .then(function (response) {
            appCtxSvc.registerCtx("vmQualifyProductLine", response.constantValues[0].value);
            let found = false;
            var validItemTypes = "";
            let parentObject = dataSource.getContextObj();
            for (var ix = 0; ix < response.constantValues[0].value.length; ix++) {
                var objectType = response.constantValues[0].value[ix];
                if(parentObject.type == objectType) {
                    found = true;
                }
                var typeX = objectType.replace("Revision", '');
                typeX = typeX.trim();
                validItemTypes = ix == 0 ? typeX : validItemTypes + "," + typeX;
            }
            if(!found && response.constantValues[1] && (response.constantValues[1].value[0] == parentObject.type)) {
                    found = true;
            }
            if(!found) {
                var errMsg = exports.getLocalizedMessage("VMNotSupportedType");
                _noty.showError(errMsg);
            }
            appCtxSvc.registerCtx("vmQualifyProductLineItem", validItemTypes);
        });
};

export let loadOccsForPLData = function (data, revisionRuleUid, effectivityDate) {
    console.log("appCtxSvc.ctx -:", appCtxSvc.ctx);
    var parentObj = appCtxSvc.ctx.locationContext.modelObject || data.ctx.pselected || data.ctx.selected;

    var treeLoadInput = {
        "displayMode": "Tree",
        "pageSize": 3000,
        "parentUid": parentObj.uid,
        "startChildNdx": 0
    };
    var listLoadInput = {
        "addAfter": true,
        "pageSize": 3000,
        "parentUid": parentObj.uid,
        "startChildNdx": 0
    };
    var gridOptions = {
        "enableGridMenu": true,
        "enablePinning": true,
        "enableSorting": false,
        "enableVerticalScrollbar": false
    };
    var arg = {};
    arg.treeLoadInput = treeLoadInput;
    arg.gridOptions = gridOptions;
    arg.contextKey = "occmgmtContext";
    arg.listLoadInput = listLoadInput;
    arg.declViewModel = data;
    if (!_.isNull(revisionRuleUid) && !_.isUndefined(revisionRuleUid)) {
        arg.revisionRuleId = revisionRuleUid;
    }
    if (!_.isNull(effectivityDate) && !_.isUndefined(effectivityDate)) {
        arg.effectivityDate = effectivityDate;
    }
    arg.sortingOrder = dataSource.getSortDirection();

    return _vTreeSvc.loadTableData(arg).then(function (response) {
        return response;
    });

};

export let expandForSKUHolder = function (contextObj) {
    var objectToBeAddededJson = {
        "primaryObjects": [
            contextObj
        ],
        "pref": {
            "expItemRev": true,
            "info": [{
                "relationName": "Vm3HasVariantHolder",
                "objectTypeNames": [
                    "ItemRevision"
                ]
            }]
        }
    }

    return _soaSVC.post('Core-2007-06-DataManagement', 'expandGRMRelationsForPrimary', objectToBeAddededJson).then(
        function (response) {
            return response;
        }
    )
}
export let doInflateSKUHolder = function (response, revisionRuleUid) {

    var responseSKUHolder = response.output[0].otherSideObjData[0].otherSideObjects;
    if (!_.isUndefined(responseSKUHolder) && !_.isNull(responseSKUHolder)) {

        if (responseSKUHolder.length > 0) {
            var skuHolder = responseSKUHolder[0];
            dataSource.setSKUHolder(skuHolder);
            exports.refreshMatrix(skuHolder, revisionRuleUid, true);
        }
    }
}
var displayNameMap = new Map();
export let refreshMatrix = function (skuHolder, revisionRuleUid, isIntialLoad) {

    var productUID = skuHolder.uid;
    var productType = skuHolder.type;
    displayNameMap.clear();

    var parentElement = "";
    exports.getOccurrentsForVM(productUID, productType, parentElement, revisionRuleUid).then(function (response) {
        var headerOccs = response.parentChildrenInfos[0].childrenInfo;
        if (headerOccs.length > 0) {
            var childVMOs = [];
            var vmoObj = headerOccs;
            for (var i = 0; i < vmoObj.length; i++) {
                var basicMO = {
                    uid: vmoObj[i].occurrenceId
                };

                var vmo = _vmoSVC.constructViewModelObjectFromModelObject(basicMO, null);

                childVMOs.push(vmo);
                if (!displayNameMap.has(vmoObj[i].occurrenceId)) {

                    displayNameMap.set(vmoObj[i].occurrenceId, vmoObj[i].displayName);
                }

            }
            var propNames = ["awb0ArchetypeId", "awb0ArchetypeRevId", "awb0Quantity"];
            var vProps = _tcVMO.getViewModelProperties(childVMOs, propNames);
            console.log(vProps);
            dataSource.setdisplayNameMap(displayNameMap);

            exports.loopSKUHeadersForChildOccs(headerOccs, productUID, productType, isIntialLoad, revisionRuleUid);
        }
        return response;
    });
}

export let loopSKUHeadersForChildOccs = function (headerOccs, productUID, productType, isIntialLoad, revisionRuleUid) {
    dataSource.setInProgressChildOccExpantion(headerOccs.length);

    var childOccs = [];
    for (var ix = 0; ix < headerOccs.length; ix++) {

        var basicMO = {
            uid: headerOccs[ix].occurrenceId
        };
        var vmo = _vmoSVC.constructViewModelObjectFromModelObject(basicMO, null);
        childOccs.push(vmo);

    }

    exports.getChildOccsForParentOccs(childOccs, isIntialLoad, revisionRuleUid);


};

/**
 * Constructs the matrix table data based on the provided header VMOs, child occurrence response, and initial load status.
 *
 * @param {Array<Object>} headerVMOs - An array of header view model objects.
 * @param {boolean} isIntialLoad - Indicates whether this is the initial load of the data.
 * @param {Array<Object>} childOccResponse - An array of child occurrence response objects.
 * @param {Object} response - The original response object.
 * @returns {Object} The original response object.
 */

let constructMatrixTableData = function (headerVMOs, isIntialLoad, childOccResponse, response) {
    if (!isIntialLoad) {
        // if uid already exists in the table, then do not add it again
        var curHeaderVMOs = dataSource.getSKUHeaderVMOs();
        var existingUids = new Set(curHeaderVMOs.map(vmo => vmo.uid));
        for (var nIx = 0; nIx < headerVMOs.length; nIx++) {
        var newHeaderVMO = headerVMOs[nIx];
        if (!existingUids.has(newHeaderVMO.uid)) {
            curHeaderVMOs.push(newHeaderVMO);
        }
    }
    dataSource.updateSKUHeaderVMOs(curHeaderVMOs);
    } else {
        var validHeaderVMOs = [];
        for (var uIX = 0; uIX < headerVMOs.length; uIX++) {
        var tHeaderObj = _vmoSVC.createViewModelObject(headerVMOs[uIX].uid, null);
        validHeaderVMOs.push(tHeaderObj);
        }
        dataSource.updateSKUHeaderVMOs(validHeaderVMOs);
    }

    for (var ix = 0; ix < childOccResponse.length; ix++) {
        dataSource.pushSKUColumnVMOs(childOccResponse[ix].childOccurrences);
    }

    var skudata = dataSource.getSKUColVMOs();
    var pldata = dataSource.getPLData();
    var skuheaderData = vmCAService.getSKUColumMovingEnabledHeaderData(headerVMOs);

    var displayNameDetails = dataSource.getdisplayNameMap();
    var prefrence = appCtxSvc.getCtx("preferences");
    _vmT2SVC.updateData(skudata, pldata, skuheaderData);
    dataSource.setPLData(pldata);
    _vmT2HSVC.updateHeader(skuheaderData, displayNameDetails);
    appCtxSvc.updatePartialCtx("searchResponseInfo", "");
    if (skuheaderData.length > 0) {
        if (appCtxSvc.getCtx("vmContext.SKUHeaderLoaded") === undefined) {
            appCtxSvc.registerCtx("vmContext.SKUHeaderLoaded", true);
        } else {
            appCtxSvc.updatePartialCtx("vmContext.SKUHeaderLoaded", true);
        }
    }

    var secondTableDataMap = _vmT2SVC.validateForHeader();

    dataSource.setSecondTableDataMap(secondTableDataMap);
    eventBus.publish("matrixTable1.plTable.reload");
    eventBus.publish("variantMatrixTable.plTable.reload");
    appCtxSvc.updateCtx("isUsedFilterSelected", false);
    appCtxSvc.updateCtx("isUnusedFilterSelected", false);
    appCtxSvc.unRegisterCtx('unsavedDataResetForFilter');
    var prefrence = appCtxSvc.getCtx("preferences");
    if (prefrence.VM_Enable_Custom_Command["0"] === "false") {
        prefrence.VM_Enable_Custom_Command["0"] = "true";
    }
    return response;
};

export let getChildOccsForParentOccs = function (
  headerOccs,
  isIntialLoad,
  revisionRuleUid
) {
  var productContext = appCtxSvc.getCtx("occmgmtContext");
  var productContextUid = productContext.currentState.pci_uid;
  var productContextType = "Awb0ProductContextInfo";

  var inputJSON = {
    input: [
      {
        parentOccurrences: headerOccs,
        inputCtxt: {
          productContext: {
            uid: productContextUid,
            type: productContextType,
          },
          pageSize: 3000,
          configuration: {
            unitNo: -1,
            revisionRule: {
              uid: revisionRuleUid,
              type: "RevisionRule",
            },
          },
        },
        firstLevelOnly: true,
        startFreshNavigation: true,
      },
    ],
  };

  _soaSVC
    .postUnchecked(
      "Internal-ActiveWorkspaceBom-2012-10-OccurrenceManagement",
      "getChildOccurrences",
      inputJSON
    )
    .then(function (response) {
      var childOccResponse = response.output[0].childOccInfos;
      if (!_.isUndefined(childOccResponse) && !_.isNull(childOccResponse)) {
        var headerVMOs = response.output[0].cursor.parentOccurrences;
        let emptyPropsVMOs = headerVMOs.filter((parentOcc) => {
          return !parentOcc.props || Object.keys(parentOcc.props).length === 0;
        });
        if (emptyPropsVMOs.length > 0) {
          _dms
            .loadObjects(
              emptyPropsVMOs.map((emptyPropsVMO) => {
                return emptyPropsVMO.uid;
              })
            )
            .then(function () {
              console.log("parent occ loaded");
              constructMatrixTableData(
                headerVMOs,
                isIntialLoad,
                childOccResponse,
                response
              );
            });
        } else {
          constructMatrixTableData(
            headerVMOs,
            isIntialLoad,
            childOccResponse,
            response
          );
        }
      }
    });
};

export let getPLTableData = function (data) {
    var pldata = dataSource.getPLdataProvider();

    if (pldata !== null) {
        //This is added to fix break on any event of first table when user comes from Content tab to Variant Matrix tab
        data.dataProviders.table1DataProvider.viewModelCollection.loadedVMObjects = pldata.tableLoadResult.childNodes;
        data.dataProviders.table1DataProvider.viewModelCollection.totalFound = pldata.tableLoadResult.childNodes.length;
        appCtxSvc.updatePartialCtx("vmContext.vmc", data.dataProviders.table1DataProvider.viewModelCollection);
        data.table1output = pldata;
    }
    return pldata;
};

export let hideVariantFeature = function () {
    appCtxSvc.updatePartialCtx('aceActiveContext.context.supportedFeatures.Awb0VariantFeature', false);
    appCtxSvc.updatePartialCtx('aceActiveContext.context.supportedFeatures.Awb0PackSimilarElementsFeature', false);
};

export let scrollPositionFunction = function () {
    var elmnt = document.getElementsByClassName("aw-jswidgets-grid");
    var scrollValmat = appCtxSvc.getCtx("matrixscrollposition");
    //elmnt[0].scrollTop = 0;
    document.getElementsByClassName("aw-jswidgets-grid")[0].scrollTop = scrollValmat;
};

export let FilterTableData = function (searchValue, updatedNodes) {
    if (appCtxSvc.getCtx("vmTableDataProvider_editInProgress")) {
        exports.FilterTableDataOnEdit(searchValue, updatedNodes);
    } else if (appCtxSvc.getCtx("SkuColumMovingEnabled")){
        vmCAService.matrixControlsOnColumnRearrange("FILTER", searchValue, updatedNodes, null, null);
    } else {
        exports.FilterTableDataProceed(searchValue, updatedNodes);
    }
}

export let FilterTableDataOnEdit = function (searchValue, updatedNodes) {
    var buttonsArr = [];
    var button = {};
    button.addClass = "btn btn-notify", button.text = saveText, button.onClick = function ($noty) {
        $noty.close();
        let matrixDataProvider = dataSource.getMatrixDataProvider();
        let modifiedProperties = matrixDataProvider.viewModelCollection.getAllModifiedProperties();
        if (modifiedProperties && modifiedProperties.length > 0) {
            eventBus.publish("awp.saveEditWithoutConfirmation", { postOperation: "FILTER", searchValue: searchValue, updatedNodes: updatedNodes });
        } else {
            exports.FilterTableDataProceed(searchValue, updatedNodes);
            eventBus.publish("awp.cancelEdit");
        }
        eventBus.publish("VariantMatrix.cancleAndSaveEditSetFlag");


    }, buttonsArr.push(button)

    var button1 = {};
    button1.addClass = "btn btn-notify", button1.text = discardText, button1.onClick = function ($noty) {
        $noty.close();
        exports.FilterTableDataProceed(searchValue, updatedNodes);
        eventBus.publish("awp.cancelEdit");
    }, buttonsArr.push(button1);
    var errMsg = exports.getLocalizedMessage("VMEditInProgress");
    _noty.showWarning(errMsg, buttonsArr)
}

export let doSKUFilterData = function(filterData) {
    if (appCtxSvc.getCtx("vmTableDataProvider_editInProgress")) {
        exports.doSKUFilterDataOnEdit(filterData);
    } else if (appCtxSvc.getCtx("SkuColumMovingEnabled")){
        vmCAService.matrixControlsOnColumnRearrange("FILTER_COLUMNS", null, null, null, filterData);
    } else {
        exports.doSKUFilterDataProceed(filterData);
    }
}

export let doSKUFilterDataOnEdit = function (filterData) {
    var buttonsArr = [];
    var button = {};
    button.addClass = "btn btn-notify", button.text = saveText, button.onClick = function ($noty) {
        $noty.close();
        let matrixDataProvider = dataSource.getMatrixDataProvider();
        let modifiedProperties = matrixDataProvider.viewModelCollection.getAllModifiedProperties();
        if (modifiedProperties && modifiedProperties.length > 0) {
            eventBus.publish("awp.saveEditWithoutConfirmation", { postOperation: "FILTER_COLUMNS", filterData: filterData });
        } else {
            exports.doSKUFilterDataProceed(filterData);
            eventBus.publish("awp.cancelEdit");
        }
        eventBus.publish("VariantMatrix.cancleAndSaveEditSetFlag");


    }, buttonsArr.push(button)

    var button1 = {};
    button1.addClass = "btn btn-notify", button1.text = discardText, button1.onClick = function ($noty) {
        $noty.close();
        exports.doSKUFilterDataProceed(filterData);
        eventBus.publish("awp.cancelEdit");
    }, buttonsArr.push(button1);
    var errMsg = exports.getLocalizedMessage("VMEditInProgress");
    _noty.showWarning(errMsg, buttonsArr)
}

export let doSKUFilterDataProceed = function(filterData) {
    var fData = filterData.filterSkuData || filterData;
    var newMap = new Map();
    for (var selectedLength = 0; selectedLength < fData.length; selectedLength++) {
        newMap.set(fData[selectedLength].uid, fData[selectedLength]);
    }

    fData = [];
    newMap.forEach(function(item, key, mapObj) {
        fData.push(item);
    });

    var skuheaderData = [];
    if (fData.length > 0) {
        skuheaderData = fData;
    } else {
        skuheaderData = vmCAService.getSKUHeaderArrangementForOperations([]);
    }

    var pldata = dataSource.getPLData();
    var secondTableDataMap = dataSource.getSecondTableDataMap();
    var skudataForFilter = [];
    var preference = appCtxSvc.getCtx("preferences");
    if (preference.VM_Enable_Custom_Command["0"] === 'false') {
        preference.VM_Enable_Custom_Command["0"] = 'true';
        eventBus.publish("VariantMatrix.cancleAndSaveEditSetFlag");
    }
    if (fData.length > 0) {
        dataSource.setFilterFlag(true);
        for (var ix = 0; ix < fData.length; ix++) {
            skudataForFilter.push(secondTableDataMap[fData[ix].uid]);
        }

    } else {

        var table2DataMap = dataSource.getSecondTableDataMap();
        dataSource.setFilterFlag(false);
        Object.keys(table2DataMap).forEach(function(key) {
            skudataForFilter.push(table2DataMap[key]);
        });
    }
    dataSource.setSkudataForFilter(skudataForFilter);
    dataSource.setFilteredHeaderData(skuheaderData);
    _vmT2HSVC.updateHeader(skuheaderData);
    _vmT2SVC.updateData(skudataForFilter, pldata, skuheaderData);
    dataSource.setPLData(pldata);
    eventBus.publish('matrixTable1.plTable.reload');
    eventBus.publish("variantMatrixTable.plTable.reload");
}

export let getOccurrentsForVM = function (productUID, productType, parentElement, revisionRuleUid) {

    var productContext = appCtxSvc.getCtx("occmgmtContext");
    var productContextUid = productContext.currentState.pci_uid;
    var productContextType = "Awb0ProductContextInfo";

    var inputJSON = {
        "inputData": {
            "requestPref": {
                "displayMode": ["Tree"],
                "savedSessionMode": ["ignore"],
                "calculateFilters": ["false"],
                "viewType": [""],
                "startFreshNavigation": ["true"]
            },
            "product": {
                "uid": productUID,
                "type": productType
            },
            "config": {
                "productContext": {
                    "uid": productContextUid,
                    "type": productContextType
                },
                "effectivityDate": "",
                "unitNo": -1,
                "revisionRule": {
                    "uid": revisionRuleUid,
                    "type": "RevisionRule"
                }

            },
            "parentElement": parentElement
        }
    };

    return _soaSVC.postUnchecked('Internal-ActiveWorkspaceBom-2019-12-OccurrenceManagement', 'getOccurrences3', inputJSON)
        .then(function (response) {

            return response;
        });
};

export let getDataSource = function () {
    return dataSource;
}

export let doRefreshTable2AfterSave = function (eventData) {
    if (dataSource != null) {
        var liveThreads = dataSource.getNoOfServerThreadsInitiated();
        if (liveThreads == 1) {
            var headerData = dataSource.getSKUHeaderVMOs();
            exports.getChildOccForSave(headerData, eventData);
            dataSource.setHeadersBeingUpdate({});
        } else {
            dataSource.setNoOfServerThreadsInitiated(liveThreads - 1);
        }
    }
}

export let getChildOccForSave = function (saveHeaderArray, eventData) {

    var productContext = appCtxSvc.getCtx("occmgmtContext");
    var productContextUid = productContext.currentState.pci_uid;
    var productContextType = "Awb0ProductContextInfo";

    var inputJSON = {
        "input": [{
            "parentOccurrences": saveHeaderArray,
            "inputCtxt": {
                "productContext": {
                    "uid": productContextUid,
                    "type": productContextType
                },
                "pageSize": 3000,
            },
            "firstLevelOnly": true,
            "startFreshNavigation": true
        }]
    };

    _soaSVC.postUnchecked('Internal-ActiveWorkspaceBom-2012-10-OccurrenceManagement', 'getChildOccurrences', inputJSON)
        .then(function (response) {
            if (response.output.length > 0) {
                var childOccResponse = response.output[0].childOccInfos;
                var oldSkusData = dataSource.getSKUColVMOs();

                var valuesMap = dataSource.getSecondTableDataMap();
                if (!_.isUndefined(childOccResponse) && !_.isNull(childOccResponse)) {

                    for (var rs = 0; rs < childOccResponse.length; rs++) {
                        oldSkusData[rs] = childOccResponse[rs].childOccurrences;
                    }

                    dataSource.replaceColData(oldSkusData);


                }


                Object.keys(valuesMap).forEach(function (key) {
                    let element = childOccResponse.find(function (eachValue) {
                        return eachValue.parent.uid === key;
                    });
                    if (element) {
                        valuesMap[key] = element.childOccurrences;
                    } else {
                        valuesMap[key] = [];
                    }

                });
                dataSource.setSecondTableDataMap(valuesMap);

                exports.callTableData();
                if(eventData && eventData.postOperation) {
                    if (eventData.postOperation == "RESET") {
                        exports.resetVariantMatrixOnCkeckFlag();
                    } else if (eventData.postOperation == "SORT") {
                        exports.performSortAfterCheckEdit(_sortDirection);
                    } else if (eventData.postOperation == "NEW_COLUMN") {
                        exports.processNewColAfterEdit(dataSource.getSKUHolder());
                    } else if (eventData.postOperation == "NEW_PART") {
                        doUpdateOccDataPLDataSingleAfterEdit();
                    } else if (eventData.postOperation == "FILTER") {
                        FilterTableDataProceed(eventData.searchValue, eventData.updatedNodes);
                    } else if (eventData.postOperation == "HIDE_UNUSED") {
                        showAndHideItemConsumedOnVariantsCheckEdit();
                    } else if (eventData.postOperation == "HIDE_USED") {
                        showAndHideItemNotConsumedOnVariantsCheckEdit();
                    } else if (eventData.postOperation == "FILTER_COLUMNS") {
                        doSKUFilterDataProceed(eventData.filterData);
                    }else {
                        eventBus.publish("variantMatrixTable.plTable.reload");
                    }
                } else {
                    eventBus.publish("variantMatrixTable.plTable.reload");
                }
            }
            return response;
        });

}

export let callTableData = function () {

    var skudata = dataSource.getSKUColVMOs();
    var pldata = dataSource.getPLData();
    var skuheaderData;
    let arrangedColumnConfig = vmCAService.getDataStuctureForColumnArrangementInfo('UnsavedSKUHeaderArragement');
    let savedColumnConfig = vmCAService.getDataStuctureForColumnArrangementInfo('SavedSKUHeaderArragement');
    if (dataSource.getFilterFlag()) {
        skuheaderData = dataSource.getFilteredHeaderData();
    } else if(arrangedColumnConfig?.length > 0 || savedColumnConfig?.length) {
        skuheaderData = vmCAService.getSKUHeaderArrangementForOperations([]);
    } else {
        skuheaderData = dataSource.getSKUHeaderVMOs();
    } 
    var displayNameDetails = dataSource.getdisplayNameMap();
    var skuHolder = dataSource.getSKUHolder();
    if (skuheaderData.length > 0) {
        _vmT2SVC.updateData(skudata, pldata, skuheaderData);
        dataSource.setPLData(pldata);
    } else if (skuheaderData.length === 0) {
        appCtxSvc.updatePartialCtx("vmContext.SKUHeaderLoaded", false);
    }
    if (skuHolder != null) {
        _vmT2HSVC.updateHeader(skuheaderData, displayNameDetails);
    }
}

export let doUpdateOccDataPLDataSingle = function () {
    if (appCtxSvc.getCtx("vmTableDataProvider_editInProgress")) {
        exports.processAddPartsAfterCheckEditInProgress();
    } else if (appCtxSvc.getCtx("SkuColumMovingEnabled")){
        vmCAService.matrixControlsOnColumnRearrange("NEW_PART", null, null, null, null);
    } else {
        exports.doUpdateOccDataPLDataSingleAfterEdit();
    }
}

export let doUpdateOccDataPLDataSingleAfterEdit = function () {
    exports.loadOccsForPLData(data).then(function (response) {
        dataSource._setvariantMatrixPLDataProvider(response);
        appCtxSvc.updatePartialCtx("vmContext.PLDataLoaded", true);
        dataSource.setFilterArray(response.tableLoadResult.updatedNodes);
        exports.callTableData();
        eventBus.publish("matrixTable1.plTable.reload");
        eventBus.publish("variantMatrixTable.plTable.reload");
        var prefrence = appCtxSvc.getCtx("preferences");
        if (prefrence.VM_Enable_Custom_Command["0"] === 'false') {
            prefrence.VM_Enable_Custom_Command["0"] = 'true';
        }
        return response;
    });
}

export let processAddPartsAfterCheckEditInProgress = function () {
    var buttonsArr = [];
    var button = {};
    button.addClass = "btn btn-notify", button.text = saveText, button.onClick = function ($noty) {
        $noty.close();
        let matrixDataProvider = dataSource.getMatrixDataProvider();
        let modifiedProperties = matrixDataProvider.viewModelCollection.getAllModifiedProperties();
        if (modifiedProperties && modifiedProperties.length > 0) {
            eventBus.publish("awp.saveEditWithoutConfirmation", { postOperation: "NEW_PART" });
        } else {
            exports.doUpdateOccDataPLDataSingleAfterEdit();
            eventBus.publish("awp.cancelEdit");
        }

        var prefrence = appCtxSvc.getCtx("preferences");
        prefrence.VM_Enable_Custom_Command["0"] = 'true';
        eventBus.publish("VariantMatrix.cancleAndSaveEditSetFlag");

    }, buttonsArr.push(button)

    var button1 = {};
    button1.addClass = "btn btn-notify", button1.text = discardText, button1.onClick = function ($noty) {
        $noty.close();
        exports.doUpdateOccDataPLDataSingleAfterEdit();
        eventBus.publish("awp.cancelEdit");
    }, buttonsArr.push(button1);
    var errMsg = exports.getLocalizedMessage("VMEditInProgress");
    _noty.showWarning(errMsg, buttonsArr)
}
export let processNewColumnForPL = function () {
    var dataSource = exports.getDataSource();
    var jsonData = dataSource.getJSONData();
    exports.loadOccsForPLData(jsonData).then(function (response) {
        dataSource._setvariantMatrixPLDataProvider(response);
        var SKUHolder = dataSource.getSKUHolder(); 
        if (SKUHolder == null) {
            var contextObj = dataSource.getContextObj();
            exports.expandForSKUHolder(contextObj).then(function (resSKUHolder) {
                exports.doInflateSKUHolder(resSKUHolder);
            });
        }
        if (SKUHolder != null) {
            if (appCtxSvc.getCtx("vmTableDataProvider_editInProgress")) {
                exports.processEditInProgress(dataSource.getSKUHolder());
            } else if (appCtxSvc.getCtx("SkuColumMovingEnabled")){
                vmCAService.matrixControlsOnColumnRearrange("NEW_COLUMN", null, null, null, null);
            } else {
                exports.processNewColAfterEdit(dataSource.getSKUHolder());
            }
        }
        return;
    });
}
export let processNewColAfterEdit = function (skuHolder) {
    var productUID = skuHolder.uid;
    var productType = skuHolder.type;

    if(dataSource.getSaveAsInprogress() == true ) {
        eventBus.publish('matrixSublocation.viewModeChanged');
        dataSource.setSaveAsInprogress(false);
        exports.refreshMatrix(skuHolder, null, false);
    } else {
        var parentElement = "";
    return exports.getOccurrentsForVM(productUID, productType, parentElement).then(function (response) {
        var headerOccs = response.parentChildrenInfos[0].childrenInfo;//response.occurrences;
        if (headerOccs.length > 0) {
            var oldChildVMOs = dataSource.getSKUHeaderVMOs();
            
            var vmoObj = headerOccs;
            var addedColumsOccId = [];
            var flag = 0;
            for (var i = 0; i < vmoObj.length; i++) {
                if (oldChildVMOs.length === 0) {
                    addedColumsOccId.push(vmoObj[i]);
                }
                for (var j = 0; j < oldChildVMOs.length; j++) {
                    if (vmoObj[i].occurrenceId === oldChildVMOs[j].uid) {
                        flag = 0;
                        break;
                    } else {
                        flag = 1;
                    }
                }
                if (flag === 1) {
                    addedColumsOccId.push(vmoObj[i]);
                }

            }
            let isIntialLoad = false;
            if(addedColumsOccId.length > 0) {
                exports.loopSKUHeadersForChildOccs(addedColumsOccId, productUID, productType, isIntialLoad);
            }
        }
        return response;
    });
    }
}

export let processEditInProgress = function (skuHolder) {
    var buttonsArr = [];
    var button = {};
    button.addClass = "btn btn-notify", button.text = saveText, button.onClick = function ($noty) {
        $noty.close();
        let matrixDataProvider = dataSource.getMatrixDataProvider();
        let modifiedProperties = matrixDataProvider.viewModelCollection.getAllModifiedProperties();
        if (modifiedProperties && modifiedProperties.length > 0) {
            eventBus.publish("awp.saveEditWithoutConfirmation", { postOperation: "NEW_COLUMN" });
        } else {
            exports.processNewColAfterEdit(skuHolder);
            eventBus.publish("awp.cancelEdit");
        }
        var prefrence = appCtxSvc.getCtx("preferences");
        prefrence.VM_Enable_Custom_Command["0"] = 'true';
        eventBus.publish("VariantMatrix.cancleAndSaveEditSetFlag");
        return "saveSuccess";

    }, buttonsArr.push(button)

    var button1 = {};
    button1.addClass = "btn btn-notify", button1.text = discardText, button1.onClick = function ($noty) {
        $noty.close();
        appCtxSvc.updatePartialCtx("editInProgress", false);
        exports.processNewColAfterEdit(skuHolder);
        eventBus.publish("awp.cancelEdit");
        return "discard"
    }, buttonsArr.push(button1);

    var errMsg = exports.getLocalizedMessage("VMEditInProgress");
    _noty.showWarning(errMsg, buttonsArr);
}

export let changeViewModeInitializeContext = function (contextData) {
    saveText = exports.getLocalizedMessage("VMSave");
    discardText = exports.getLocalizedMessage("VMDiscard");
    okText = exports.getLocalizedMessage("VMOk");
    data = contextData;
    var locationCtx = appCtxSvc.getCtx("locationContext");
    var selectedObj = appCtxSvc.getCtx("prevSelected");
    appCtxSvc.updateCtx("locationContext", {
        "ActiveWorkspace:Location": locationCtx["ActiveWorkspace:Location"],
        "ActiveWorkspace:SubLocation": locationCtx["ActiveWorkspace:SubLocation"],
        modelObject: selectedObj
    });
    var contextObj = appCtxSvc.ctx.locationContext.modelObject;
    var cellProperty = appCtxSvc.getCtx("preferences.VM_Matrix_Cell_Attribute[0]");

    appCtxSvc.registerCtx("selectivePasteCellID", "NA");

    dataSource = _vmDS.createNewVariantMatrixDataSource({
        PLItemRevision: contextObj
    });
    dataSource.setJSONData(data);
    dataSource.setContextObj(contextObj);
    dataSource.setcellProperty(cellProperty);
    exports.registerContext();
    exports.loadOccsForPLData(data).then(function (response) {

        dataSource._setvariantMatrixPLDataProvider(response);
        exports.callTableData();
        eventBus.publish("matrixTable1.plTable.reload");
        appCtxSvc.updatePartialCtx("matrixscrollposition", 0);
        appCtxSvc.updatePartialCtx("vmContext.PLDataLoaded", true);
        return response;
    });
    exports.expandForSKUHolder(contextObj).then(function (response) {
        exports.doInflateSKUHolder(response);
    });
}

export let checkVMLicense = function () {
    var request = {
        'featureKey': 'variant_matrix',
        'action': 'get'
    };

    _soaSVC.postUnchecked('Core-2008-03-Session', 'connect', request).then(function (response) {
        //response.outputVal = 1;
        if (response.outputVal && parseInt(response.outputVal) > 0) {
            appCtxSvc.updatePartialCtx("vmLicenceAvailability", true);
        } else {
            if( response.ServiceData && response.ServiceData.partialErrors && response.ServiceData.partialErrors.length ) {
                var errValue = response.ServiceData.partialErrors[ 0 ].errorValues[ 0 ];
                messageService.showWarning( errValue.message );
            }
            appCtxSvc.updatePartialCtx("vmLicenceAvailability", false);
            let noLicenseError = exports.getLocalizedMessage("VMNoLicense");
            messageService.showError(noLicenseError);
        }
    })
}

eventBus.subscribe("resetFilter", function() {
    appCtxSvc.unRegisterCtx('unsavedDataResetForFilter');
});

export let processColumnsAfterCut = function (deletedHeaderUID) {
    var dataSource = exports.getDataSource();
    var SKUHolder = dataSource.getSKUHolder();
    if (SKUHolder == null) {
        var contextObj = dataSource.getContextObj();
        exports.expandForSKUHolder(contextObj).then(function (response) {
            exports.doInflateSKUHolder(response);
        });
    }
    if (SKUHolder != null) {
        var headerVMOS = dataSource.getSKUHeaderVMOs();
        for (var ix = 0; ix < headerVMOS.length; ix++) {
            var headerUID = headerVMOS[ix].props.awb0UnderlyingObject.dbValues[0];
            if (headerUID === deletedHeaderUID) {
                headerVMOS.splice(ix, 1);
                break;
            }
        }
        dataSource.updateSKUHeaderVMOs(headerVMOS);
        exports.callTableData();
        eventBus.publish("variantMatrixTable.plTable.reload");
    }
}

export let resetVariantMatrix = function () {
    if (appCtxSvc.getCtx("vmTableDataProvider_editInProgress")) {
        resetVariantMatrixOnEdit();
    } else if (appCtxSvc.getCtx("SkuColumMovingEnabled")){
        vmCAService.matrixControlsOnColumnRearrange("RESET", null, null, null, null);
    } else {
        exports.resetVariantMatrixOnCkeckFlag();
    }
    appCtxSvc.updateCtx( 'isUsedFilterSelected', false );
    appCtxSvc.updateCtx( 'isUnusedFilterSelected', false);
}

export let resetVariantMatrixOnCkeckFlag = function () {
    dataSource.setSortDirection(null);
    exports.deregister();
    var prefrence = appCtxSvc.getCtx("preferences");
    appCtxSvc.updatePartialCtx("sorting", true);
    appCtxSvc.updatePartialCtx("hideAndShow", true);
    prefrence.VM_Enable_Custom_Command["0"] = 'true';

    exports.loadOccsForPLData(data).then(function (response) {
        dataSource._setvariantMatrixPLDataProvider(response);
        dataSource.setFilterFlag(false);
        exports.callTableData();
        eventBus.publish("matrixTable1.plTable.reload");
        eventBus.publish("variantMatrixTable.plTable.reload");
        appCtxSvc.updatePartialCtx('searchResponseInfo.searchFilterCategories',[]);
        appCtxSvc.unRegisterCtx("searchResponseInfo.activeFilters"); 
        eventBus.publish('resetFilter');
        eventBus.publish("clearSearchText");       
        appCtxSvc.updatePartialCtx("matrixscrollposition", 0);
        return response;
    });
}

let resetVariantMatrixOnEdit = function () {
    var buttonsArr = [];
    var button = {};
    button.addClass = "btn btn-notify", button.text = saveText, button.onClick = function ($noty) {
        $noty.close();

        let matrixDataProvider = dataSource.getMatrixDataProvider();
        let modifiedProperties = matrixDataProvider.viewModelCollection.getAllModifiedProperties();
        if (modifiedProperties && modifiedProperties.length > 0) {
            eventBus.publish("awp.saveEditWithoutConfirmation", { postOperation: "RESET" });
        } else {
            exports.resetVariantMatrixOnCkeckFlag();
            eventBus.publish("awp.cancelEdit");
        }

        var prefrence = appCtxSvc.getCtx("preferences");
        prefrence.VM_Enable_Custom_Command["0"] = 'true';
        eventBus.publish("VariantMatrix.cancleAndSaveEditSetFlag");

    }, buttonsArr.push(button)

    var button1 = {};
    button1.addClass = "btn btn-notify", button1.text = discardText, button1.onClick = function ($noty) {
        $noty.close();
        exports.resetVariantMatrixOnCkeckFlag();
        eventBus.publish("awp.cancelEdit");
    }, buttonsArr.push(button1);
    var errMsg = exports.getLocalizedMessage("VMEditInProgress");
    _noty.showWarning(errMsg, buttonsArr)
}


export let deregister = function () {
    $(document.body).removeClass('validation-failed-column');
    $(document.body).removeClass('aw-ui-showHighlight');
    appCtxSvc.updatePartialCtx("vmControlsHideCommand", true);
    _vmT2SVC.setUnUsedRowData([]);
}

/**
 * Removes any highlights from the UI and resets the variant matrix.
 * 
 * @author : Ancy Mathai
 */

let resetSearchFilter = function() {
    removeHighlights();
    resetVariantMatrix();
}

/**
 * Adds an event listener to the search reset icon that calls the `resetSearchFilter()` function when clicked.
 *
 * This function is used to reset the search filter and clear any highlights from the variant matrix UI.
 * 
 * @author : Ancy Mathai
 */
export let eventListerForResetSearchFilter = function() {
    let resetIcon = document.querySelector('.sw-search-resetContainer');
    resetIcon.addEventListener('click', resetSearchFilter, { once: true });
}

/**
 * Clears the value of the search box in the data object.
 * @param {Object} data - The data object containing the search box.
 * 
 * @author : Ancy Mathai
 */
export let clearSearchText = function(data) {
    data.dispatch( { path:'data.searchBox.dbValue', value:'' } );
}

let doExportToExcel = function () {
    var pldata = dataSource.getPLData();

    var skuheaderData;
    if (dataSource.getFilterFlag()) {
        skuheaderData = dataSource.getFilteredHeaderData();
    } else {
        skuheaderData = dataSource.getSKUHeaderVMOs();
    }

    var forSkuHeader = [];
    var dataForExport = [];
    let rigthHeaderInternal = [];
    for (var i = 0; i < skuheaderData.length; i++) {
        forSkuHeader.push(skuheaderData[i].props.awb0DisplayedName.uiValues[0]);
        rigthHeaderInternal.push(skuheaderData[i].props.awb0UnderlyingObject.dbValues[0]);
    }

    let matrixDataProvider = dataSource.getMatrixDataProvider();
    let rightTableVMO = [];
    if( matrixDataProvider && matrixDataProvider.viewModelCollection) {
        rightTableVMO = matrixDataProvider.viewModelCollection.loadedVMObjects;
    }
    
    var skuVar = [];

    rightTableVMO.forEach(rightVMO => {
        let rRowData = [];
        rigthHeaderInternal.forEach(rightColumnUid => {
           let value = '';
           if(rightVMO.props[rightColumnUid].type == "BOOLEAN" && rightVMO.props[rightColumnUid].dbValue[0] == true) {
            value = 'S';
           } else {
            value =  rightVMO.props[rightColumnUid].uiValue;
           }
           
           rRowData.push(value)
        });
        skuVar.push(rRowData);
    });

    dataForExport.push(forSkuHeader);
    for (var j = 0; j < skuVar.length; j++) {
        var skusVar = skuVar[j];
        dataForExport.push(skusVar)
    }

    var plHeader = dataSource.getPLdataProvider();

    var leftHeader = [];
    var leftHeaderInternal = [];
    var plHeaderData = plHeader.tableLoadResult.columnConfig.columns;
    if(plHeaderData) {
        processColumns(plHeaderData);
        var plHeaderData = dataSource.getVisibleColumns();
        var headerLength = 20;
        if (plHeaderData.length < headerLength) {
            headerLength = plHeaderData.length;
        }
    }

   


    for (var plH = 0; plH < headerLength; plH++) {
        var plHData = plHeaderData[plH].displayName;
        var plHDataInternal = plHeaderData[plH].propertyName;
        leftHeader.push(plHData);
        leftHeaderInternal.push(plHDataInternal);
    }

    var gPLArraydata = [];
    for (var pl = 0; pl < pldata.length; pl++) {
        var plDisplayData = pldata[pl].props;

        var lPLDAta = [];

        for (var hIx = 0; hIx < leftHeaderInternal.length; hIx++) {

            if (!_.isUndefined(plDisplayData[leftHeaderInternal[hIx]])) {
                lPLDAta.push(plDisplayData[leftHeaderInternal[hIx]].displayValues[0]);
            } else {
                lPLDAta.push(" ");
            }

        }

        gPLArraydata.push(lPLDAta);
    }


    var leftDataExport = [];
    leftDataExport.push(leftHeader);
    for (var i = 0; i < gPLArraydata.length; i++) {
        var leftArr = gPLArraydata[i];
        leftDataExport.push(leftArr);

    }

    var finalDataExport = leftDataExport.map(function (value, index) {
        return leftDataExport[index].concat(dataForExport[index]);
    });



    var lineArray = [];
    finalDataExport.forEach(function (infoArray, index) {
        var line = infoArray.join(" \t");
        lineArray.push(line);
    });
    var csvContent = lineArray.join("\r\n");
    var file_name = "VM_Export_" + dataSource.getPLRevision().props.object_name.dbValues[0] + ".csv";
    /* for Array of Strings */
    var excel_file = document.createElement('a');
    excel_file.setAttribute('href', 'data:application/vnd.ms-excel;charset=utf-8,' + encodeURIComponent(csvContent));
    excel_file.setAttribute('download', file_name);
    document.body.appendChild(excel_file);
    excel_file.click();
    document.body.removeChild(excel_file);


};
let processColumns = function (plHeaderData) {

    var activeColumns = [];
    for (var i = 0; i < plHeaderData.length; i++) {
        if (!plHeaderData[i].hiddenFlag) {
            activeColumns.push(plHeaderData[i]);
        }

    }
    dataSource.setVisibleColumns(activeColumns);

}

export let performSort = function (sortDirection) {
    _sortDirection = sortDirection;
    if (appCtxSvc.getCtx("vmTableDataProvider_editInProgress")) {
        performSortOnEdit(sortDirection);
    } else if (appCtxSvc.getCtx("SkuColumMovingEnabled")){
        vmCAService.matrixControlsOnColumnRearrange("SORT", null, null, sortDirection, null);
    } else {
        exports.performSortAfterCheckEdit(sortDirection);
    }
}

let performSortOnEdit = function (sortDirection) {
    var buttonsArr = [];
    var button = {};
    button.addClass = "btn btn-notify", button.text = saveText, button.onClick = function ($noty) {
        $noty.close();
        let matrixDataProvider = dataSource.getMatrixDataProvider();
        let modifiedProperties = matrixDataProvider.viewModelCollection.getAllModifiedProperties();
        if (modifiedProperties && modifiedProperties.length > 0) {
            eventBus.publish("awp.saveEditWithoutConfirmation", { postOperation: "SORT" });
        } else {
            exports.performSortAfterCheckEdit(sortDirection);
            eventBus.publish("awp.cancelEdit");
        }
        eventBus.publish("VariantMatrix.cancleAndSaveEditSetFlag");

    }, buttonsArr.push(button)

    var button1 = {};
    button1.addClass = "btn btn-notify", button1.text = discardText, button1.onClick = function ($noty) {
        $noty.close();
        exports.performSortAfterCheckEdit();
        eventBus.publish("awp.cancelEdit");
    }, buttonsArr.push(button1);
    var errMsg = exports.getLocalizedMessage("VMEditInProgress");
    _noty.showWarning(errMsg, buttonsArr)
}

export let performSortAfterCheckEdit = function (sortDirection) {

    var prefrence = appCtxSvc.getCtx("preferences");
    prefrence.VM_Enable_Custom_Command["0"] = 'true';
    appCtxSvc.updatePartialCtx("editInProgress", false);
    dataSource.setSortDirection(sortDirection);
    appCtxSvc.updatePartialCtx("sorting", sortDirection === "ASC" ? false : true);
    exports.loadOccsForPLData(data).then(function (response) {
        dataSource._setvariantMatrixPLDataProvider(response);
        exports.callTableData();
        eventBus.publish("matrixTable1.plTable.reload");
        eventBus.publish("variantMatrixTable.plTable.reload");
        return response;
    });
}

export let useModuleVariantsInPL = function (commandContext) {
    //Get objects to create
    // 1. Selected Module 
    // 2. Selected Module Variants 
    var selectedModule = _appCtxSvc.ctx.selected;
    var selectedModuleVariants = commandContext.selectionModel.getSelection();
    
    var tobeAddedModuleVariants = [];
    var seqNo = "";
    if (selectedModuleVariants.length > 0) {
        if (selectedModule != null) {
            seqNo = selectedModule.props.awb0Sequence.dbValues[0];
            seqNo = (parseInt(seqNo) + 1).toString();
            // Check if the element already exists
            var pldata = dataSource.getPLData();
            for (var iy = 0; iy < selectedModuleVariants.length; iy++) {
                var flag = 0;
                for (var iz = 0; iz < pldata.length; iz++) {
                    if (pldata[iz].props.awb0UnderlyingObject.dbValue === selectedModuleVariants[iy]) {
                        flag = 1;
                        break;
                    }
                }
                if (flag === 0) {
                    tobeAddedModuleVariants.push(cdm.getObject(selectedModuleVariants[iy]));
                }
            }
            if (tobeAddedModuleVariants.length === 0) {
                var buttonsArr = [];
                var button = {};
                var okText = getLocalizedMessage("VMOk");
                button.addClass = "btn btn-notify", button.text = okText, button.onClick = function ($noty) {
                    $noty.close();
                }, buttonsArr.push(button)
                var errMsg = getLocalizedMessage("VMNoModuleVariants");
                _noty.showWarning(errMsg, buttonsArr)
            }
            else {
                addObjectToModule(selectedModule, tobeAddedModuleVariants).then(
                    function (response) {
                        var objectsToBeUpdated = [];
                        for (var ix = 0; ix < response.selectedNewElementInfo.newElements.length; ix++) {
                            var createVmo = response.selectedNewElementInfo.newElements[ix];
                            var setAddedObjectProperty = _vmoSVC.constructViewModelObjectFromModelObject(createVmo, 'edit', null, null, true);
                            objectsToBeUpdated.push(setAddedObjectProperty);
                        }
                        setSameSeqNoAsModule(seqNo, objectsToBeUpdated);
                    }
                )
            }
        }
    }
}
let addObjectToModule = function (selectedModule, selectedModuleVariants) {


    var productContext = appCtxSvc.getCtx("occmgmtContext");
    var productContextUid = productContext.currentState.pci_uid;
    var productContextType = "Awb0ProductContextInfo";
    var objectToBeAddededJson = {
        "input": {
            objectsToBeAdded: selectedModuleVariants,
            parentElement: appCtxSvc.getCtx('locationContext.modelObject'),
            inputCtxt: {
                productContext: {
                    uid: productContextUid,
                    type: productContextType

                }
            },
            addObjectIntent: '',
            fetchPagedOccurrences: true,
            requestPref: { displayMode: ["Tree"] },
            numberOfElements: 1,
            createInputs: []
        }
    }
    return _soaSVC.post('Internal-ActiveWorkspaceBom-2021-06-OccurrenceManagement', 'addObject3', objectToBeAddededJson).then(
        function (response) {
            return response;
        }
    )
}
let setSameSeqNoAsModule = function (seqNo, objectsToBeUpdated) {
    if (objectsToBeUpdated.length > 0) {
        let inputs = [
            {
                objs: objectsToBeUpdated,
                propertyNames: ["awb0Sequence"],
                isPessimisticLock: false
            }
        ]
        _dms.loadViewModelForEditing2(inputs).then(function (response) {

            var inputs = [];
            for (var iy = 0; iy < objectsToBeUpdated.length; iy++) {
                var input = _dms.getSaveViewModelEditAndSubmitToWorkflowInput(objectsToBeUpdated[iy]);
                const viewModelObjects = JSON.parse(response.viewModelObjectsJsonStrings[0]).objects;
                const versionServerVMO = viewModelObjects[0];
                var lsd = versionServerVMO.props.awb0Sequence.srcObjLsd;
                if (!input.viewModelProperties) {
                    input.viewModelProperties = [];
                }
                var dbValues = [];
                dbValues.push(seqNo);
                var vmProp = {
                    propertyName: "awb0Sequence",
                    dbValues: dbValues,
                    uiValues: dbValues,
                    intermediateObjectUids: [],
                    srcObjLsd: lsd,
                    isModifiable: true
                };

                input.viewModelProperties.push(vmProp);
                inputs.push(input);
            }

            return _dms.saveViewModelEditAndSubmitWorkflow(inputs).then(function (response) {
                exports.doUpdateOccDataPLDataSingle();
            });

        });
    }
}

export let FilterTableDataProceed = function (searchValue, updatedNodes) {
    var filterData = [];
    var fd = [];
    var updatedPlData = [];
    var searchData = searchValue;
    var prefrence = appCtxSvc.getCtx("preferences");
    if (prefrence.VM_Enable_Custom_Command["0"] === 'false') {
        prefrence.VM_Enable_Custom_Command["0"] = 'true';
        eventBus.publish("VariantMatrix.cancleAndSaveEditSetFlag");
    }
    appCtxSvc.updatePartialCtx("editInProgress", false);
    appCtxSvc.updatePartialCtx("vmControlsHideCommand", false);
    appCtxSvc.updatePartialCtx('hideAndShow', true);

    var sd = searchData.toLowerCase();
    if (searchData[0] === "*") {
        var searchString = searchData.substr(1);
        enableHighlights([searchString]);
    } else if (searchData === "") {
        resetSearchFilter();
    }
    else {
        enableHighlights([searchData]);
    }

    $(document.body).addClass('aw-ui-showHighlight');
    if (searchData === "*") {
        appCtxSvc.updatePartialCtx("vmControlsHideCommand", true);
        eventBus.publish("filterTableData.success", []);
        return;
    }
    var pldata = dataSource.getFilterArray();
    var pldataUpdated = updatedNodes;

    for (var mi = 0; mi < pldata.length; mi++) {
        for (var si = 0; si < pldataUpdated.length; si++) {
            if (pldata[mi].uid === pldataUpdated[si].uid && pldata[mi].cellHeader1 !== pldataUpdated[si].cellHeader1) {
                var plUpdatedLowerCase = pldataUpdated[si].cellHeader1.toLowerCase();
                if (plUpdatedLowerCase.indexOf(sd) !== -1) {
                    updatedPlData.push(pldata[mi]);
                }
            }
        }
    }

    if (sd.indexOf("*") !== -1) {
        var starData = sd.split("*");
        for (var ft = 0; ft < pldata.length; ft++) {
            var flag = 0;
            var tableDataName = pldata[ft].cellHeader1;
            var td = tableDataName.toLowerCase();
            for (var sd = 0; sd < starData.length; sd++) {
                if (starData[sd].length > 0) {
                    if (td.indexOf(starData[sd]) !== -1) {
                        flag = 1;
                    } else {
                        flag = 0;
                        break;
                    }
                }
            }
            if (flag === 1) {
                fd.push(pldata[ft]);
            }
        }
    } else {
        for (var ft = 0; ft < pldata.length; ft++) {
            var tableDataName = pldata[ft].cellHeader1;
            var td = tableDataName.toLowerCase();
            if (td.indexOf(sd) !== -1) {
                fd.push(pldata[ft]);
            }
        }
    }


    for (var cpl = 0; cpl < pldata.length; cpl++) {
        var flag = 0;
        for (var filter = 0; filter < fd.length; filter++) {
            if (pldata[cpl].uid === fd[filter].uid) {
                flag = 1;
                break;
            }
        }
        if (flag === 0) {
            filterData.push(pldata[cpl]);
        }
    }
    if (updatedPlData.length > 0) {
        var indexValue = [];
        for (var rfd = 0; rfd < filterData.length; rfd++) {
            for (var ud = 0; ud < updatedPlData.length; ud++) {
                if (filterData[rfd].uid === updatedPlData[ud].uid) {
                    //filterData.splice[rfd];
                    indexValue.push(rfd);
                }
            }
        }
        for (var iv = 0; iv < indexValue.length; iv++) {
            filterData.splice(indexValue[iv], 1);
        }

    }

    if (filterData.length <= 0) {
        appCtxSvc.updatePartialCtx("vmControlsHideCommand", true);
        eventBus.publish("filterTableData.success", []);
    } else {
        eventBus.publish("filterTableData.success", filterData);
    }
}

/**
 * Removes any highlights that were previously applied to the UI.
 * This function is used to clear any highlighting that was done, for example
 * when searching for and highlighting text in the variant matrix table.
 * 
 * @author : Ancy Mathai
 */
export let removeHighlights = function () {
    var highlighter = appCtxSvc.getCtx("highlighter");
    if (highlighter === undefined) {
        highlighter = {};
        appCtxSvc.registerCtx("highlighter", highlighter);
    } else {
        appCtxSvc.updateCtx("highlighter", {});
    } 
}

export let enableHighlights = function (searchTermsToHighlight) {

    var highlightMatchString = searchTermsToHighlight.join("|");
    highlightMatchString = escapeRegexSpecialChars(highlightMatchString);
    var regEx = new RegExp('(' + highlightMatchString + ')', 'gi');
    var ctx = appCtxSvc.getCtx("highlighter");
    if (ctx === undefined) {
        ctx = {};
        appCtxSvc.registerCtx("highlighter", ctx);
    }
    ctx.regEx = regEx;
    ctx.style = '<span class="aw-widgets-showCellHighlighter">$1</span>';
    appCtxSvc.updateCtx("highlighter", ctx);
}

export let escapeRegexSpecialChars = function (regex) {
    return regex.replace(/[-\/\\^$+.()[\]{}]/g, '\\$&');
};

export let eventWrapperLoadOccsForHideShowRows = function () {
    loadOccsForPLData(data).then(function (response) {
        dataSource._setvariantMatrixPLDataProvider(response);
        var prefrence = appCtxSvc.getCtx("preferences");
        if (prefrence.VM_Enable_Custom_Command["0"] === 'false') {
            prefrence.VM_Enable_Custom_Command["0"] = 'true';
            eventBus.publish("VariantMatrix.cancleAndSaveEditSetFlag");
        }
        appCtxSvc.updatePartialCtx("editInProgress", false);
        callTableData();
        eventBus.publish('matrixTable1.plTable.reload');
        eventBus.publish("variantMatrixTable.plTable.reload");
        return response;
    });
}


/**
 *
 * This function accesses the matrix data provider from the data source,
 * retrieves view model objects which is coming from data provider which will have lates wuantity value
 * and filters these VMOs to find those where all quantity is empty.
 * @returns {object[]} - objects with empty quantity values
 * @author: Rohan Patil
 * 
 */
let getPartsWithQuantityNotFilled= function () {
    let matrixDataProvider = dataSource.getMatrixDataProvider();
    let rightTableVMO = [];
    if( matrixDataProvider && matrixDataProvider.viewModelCollection) {
        rightTableVMO = matrixDataProvider.viewModelCollection.loadedVMObjects;
    }

    return rightTableVMO
        .filter(item => 
            Object.values(item.props).every(prop => prop.uiValue === "")
        )
        .map(item => item);
    }

/**
 * Maps product lines to their variants and filters unused quantity VMOs based on the mapping.
 *
 * This function retrieves display data, table VMOs, and unused quantity VMOs, then creates a mapping
 * of product lines to their variants. It filters and returns the VMOs where all variants are present
 * in the unused quantity VMOs and their product line.
 * @returns {object[]} - 1. module/product Line 2. Its Variants 3. All variants with quantity not filled
 * @author: Rohan Patil
 *
 */
let mapingOfProductLineAndItsVariant = function() {

    var displayData = _vmT2SVC.getTable2BodyData();
    let table1VMOs = getDataSource().getPLData();
    let unusedQtyVMO = getPartsWithQuantityNotFilled();
    let unusedVariantsUidSet = new Set(unusedQtyVMO.map(e => e.underlyingUid));

    let productLineToVarient=displayData
        .filter(e => e.isModule)
        .map(module => {
            let matchingModule = table1VMOs.find(e => e.props.awb0UnderlyingObject.dbValues[0] === module.uid);
            let moduleSequence = parseInt(matchingModule.props.awb0Sequence.dbValues[0]);

            let variants = table1VMOs.filter(v => {
                let variantSequence = parseInt(v.props.awb0Sequence.dbValues[0]);
                return (variantSequence - 1) === moduleSequence;
            });

            let variantsUid = variants.map(e => e.props.awb0UnderlyingObject.dbValues[0]);

            let allPresent = variantsUid.every(item => unusedVariantsUidSet.has(item));

            return {
                module: matchingModule,
                variants: variants,
                allVariantsPresentInUnused: allPresent
            };
        });

        return unusedQtyVMO.filter((vmo) => {
          let productLine = productLineToVarient.filter( (e) => e["module"].props.awb0UnderlyingObject.dbValues[0] == vmo.underlyingUid )[0];

          return (
            (productLine != undefined && productLine.allVariantsPresentInUnused) 
            || productLine == undefined
          );
        }); 
};


/**
 * Handles the visibility of items consumed on variants based on different context states.
 *
 * This function checks the application context for different states (`editInProgress`, 
 * `SkuColumMovingEnabled`) and calls the appropriate function to show or hide items consumed 
 * on variants. If editing is in progress, it calls `showAndHideItemConsumedOnVariantsOnEdit`.
 * If SKU column moving is enabled, it calls `matrixControlsOnColumnRearrange` with specific
 * parameters. Otherwise, it calls `showAndHideItemConsumedOnVariantsAfterEdit`.
 * @author: Rohan Patil
 */

export let showAndHideItemConsumedOnVariantsCheckEdit = function () {
    if (appCtxSvc.getCtx("vmTableDataProvider_editInProgress")) {
        showAndHideItemConsumedOnVariantsOnEdit();
    } else if (appCtxSvc.getCtx("SkuColumMovingEnabled")){
        vmCAService.matrixControlsOnColumnRearrange("HIDE_UNUSED", null, null, null, null);
    } else {
        showAndHideItemConsumedOnVariantsAfterEdit();
    }
}

/**
 * Shows and hides items consumed on variants during the edit process.
 *
 * This function sets up the notification buttons for saving or discarding changes
 * during the edit process of the variant matrix. It handles the click events for
 * these buttons, managing the save and cancel actions, and publishes relevant events
 * to the event bus.
 * @author: Rohan Patil
 *
 */
let showAndHideItemConsumedOnVariantsOnEdit = function () {
    var buttonsArr = [];
    var button = {};
    let saveText = exports.getLocalizedMessage("VMSave");
    let discardText = exports.getLocalizedMessage("VMDiscard");
    button.addClass = "btn btn-notify", button.text = saveText, button.onClick = function ($noty) {
        $noty.close();
        let matrixDataProvider = dataSource.getMatrixDataProvider();
        let modifiedProperties = matrixDataProvider.viewModelCollection.getAllModifiedProperties();
        if (modifiedProperties && modifiedProperties.length > 0) {
            eventBus.publish("awp.saveEditWithoutConfirmation", { postOperation: "HIDE_UNUSED"});
        } else {
            eventBus.publish("awp.cancelEdit");
            showAndHideItemConsumedOnVariantsAfterEdit();
        }
        eventBus.publish("VariantMatrix.cancleAndSaveEditSetFlag");

    }, buttonsArr.push(button)

    var button1 = {};
    button1.addClass = "btn btn-notify", button1.text = discardText, button1.onClick = function ($noty) {
        $noty.close();
        eventBus.publish("awp.cancelEdit");
        showAndHideItemConsumedOnVariantsAfterEdit();
    }, buttonsArr.push(button1);
    var errMsg = exports.getLocalizedMessage("VMEditInProgress");
    _noty.showWarning(errMsg, buttonsArr)
}

/**
 * Filters and publishes the data of items consumed on variants after editing.
 *
 * This function retrieves the filter array from the data source and the list of 
 * unused quantity VMOs (ViewModel Objects) with empty quantity. It then filters
 * the data to which has quantity  filled and pushes that data in filterData
 * @returns {object[]} - objects with filled quantity values
 * @author: Rohan Patil
 */

export let showAndHideItemConsumedOnVariantsAfterEdit = function () {
    let filterData= [];
    // loadPLData();
    let pldata = dataSource.getFilterArray();
    pldata.length===0?pldata=dataSource.getPLData():dataSource.getFilterArray();
    let unusedQtyVMO = getPartsWithQuantityNotFilled();
    if(!appCtxSvc.getCtx("isUsedFilterSelected")){
        appCtxSvc.updateCtx( 'isUsedFilterSelected', true);
    pldata.forEach(pldataElement => {
        let elementFound = unusedQtyVMO.find(function (eachValue) {
            return eachValue.underlyingUid === pldataElement.props.awb0UnderlyingObject.dbValue;
        });
        if(elementFound) {
            filterData.push(pldataElement);
        }
    });
    eventBus.publish("filterTableData.success", filterData);    
}else {
    eventBus.publish("filterTableData.success", !pldata);
    appCtxSvc.updateCtx( 'isUsedFilterSelected', false);
}
}

/**
 * Handles the visibility of items not consumed on variants based on different context states.
 *
 * This function checks the application context for different states (`vmTableDataProvider_editInProgress`, 
 * `SkuColumMovingEnabled`) and calls the appropriate function to show or hide items not consumed 
 * on variants. If editing is in progress, it calls `showAndHideItemNotConsumedOnVariantsOnEdit`.
 * If SKU column moving is enabled, it calls `matrixControlsOnColumnRearrange` with specific
 * parameters. Otherwise, it calls `showAndHideItemNotConsumedOnVariantsAfterEdit`.
 * @author: Rohan Patil
 */

export let showAndHideItemNotConsumedOnVariantsCheckEdit = function () {
    if (appCtxSvc.getCtx("vmTableDataProvider_editInProgress")) {
        showAndHideItemNotConsumedOnVariantsOnEdit();
    } else if (appCtxSvc.getCtx("SkuColumMovingEnabled")){
        vmCAService.matrixControlsOnColumnRearrange("HIDE_USED", null, null, null, null);
    } else {
        showAndHideItemNotConsumedOnVariantsAfterEdit();
    }
}
/**
 * Shows and hides items not consumed on variants during the edit process.
 *
 * This function sets up the notification buttons for saving or discarding changes
 * during the edit process of the variant matrix. It handles the click events for
 * these buttons, managing the save and cancel actions
 * @author: Rohan Patil
 */
    let showAndHideItemNotConsumedOnVariantsOnEdit = function () {
        var buttonsArr = [];
        var button = {};
        let saveText = exports.getLocalizedMessage("VMSave");
        let discardText = exports.getLocalizedMessage("VMDiscard");
        button.addClass = "btn btn-notify", button.text = saveText, button.onClick = function ($noty) {
            $noty.close();
            let matrixDataProvider = dataSource.getMatrixDataProvider();
            let modifiedProperties = matrixDataProvider.viewModelCollection.getAllModifiedProperties();
            if (modifiedProperties && modifiedProperties.length > 0) {
                 eventBus.publish("awp.saveEditWithoutConfirmation", { postOperation: "HIDE_USED"});
            } else {
                eventBus.publish("awp.cancelEdit");
                showAndHideItemNotConsumedOnVariantsAfterEdit();
            }
            eventBus.publish("VariantMatrix.cancleAndSaveEditSetFlag");
    
        }, buttonsArr.push(button)
        
        var button1 = {};
        button1.addClass = "btn btn-notify", button1.text = discardText, button1.onClick = function ($noty) {
            $noty.close();
            eventBus.publish("awp.cancelEdit");
            showAndHideItemNotConsumedOnVariantsAfterEdit();
        }, buttonsArr.push(button1);
        var errMsg = exports.getLocalizedMessage("VMEditInProgress");
        _noty.showWarning(errMsg, buttonsArr)
    }
 

/**
 * Filters and publishes the data of items consumed on variants after editing.
 *
 * This function retrieves the filter array from the data source and the list of 
 * unused quantity VMOs (ViewModel Objects) with empty quantity. It then filters
 * the data to which has quantity not filled in  unused quantity filled and pushes that data in filterData
 * @returns {object[]} - objects with empty quantity values
 * @author: Rohan Patil
 */
  export  let showAndHideItemNotConsumedOnVariantsAfterEdit = function () {
        let filterData= [];
        // loadPLData();
        let pldata = dataSource.getFilterArray();
        pldata.length===0?pldata=dataSource.getPLData():dataSource.getFilterArray();
       let unusedQtyVMO=mapingOfProductLineAndItsVariant();
       if(!appCtxSvc.getCtx("isUnusedFilterSelected")){
        appCtxSvc.updateCtx( 'isUnusedFilterSelected', true);
        pldata.forEach(pldataElement => {
            let elementFound = unusedQtyVMO.find(function (eachValue) {
                return eachValue.underlyingUid === pldataElement.props.awb0UnderlyingObject.dbValue;
            });
            if(!elementFound) {
                filterData.push(pldataElement);
            }
        });
        eventBus.publish("filterTableData.success", filterData);
    }else {
        eventBus.publish("filterTableData.success", !pldata);
        appCtxSvc.updateCtx( 'isUnusedFilterSelected', false);
    }
}

export let showSubstituteOnPLTable = function(subsVMOlist) {

    var plData = dataSource.getPLData();
    var anchorObj = subsVMOlist[0];
    var anchorObjUID = anchorObj.uid;
    var insertIndex = -1;
    var plDataLength = plData.length;
    for (var ix = 0; ix < plDataLength; ix++) {
        var rowData = plData[ix];
        var rowDataUID = rowData.uid;
        if (anchorObjUID === rowDataUID) {
            insertIndex = ix;
            break;
        }
    }

    if (subsVMOlist.length > 1) {

        if (insertIndex >= 0) {
            if (insertIndex === (plData.length - 1)) {
                for (var iy = 1; iy < subsVMOlist.length; iy++) {
                    var subVMO = subsVMOlist[iy];
                    plData.push(subVMO);

                }

            } else {
                var nextData = plData[insertIndex + 1];
                if ((nextData.type === "Awb0DesignElement") || (nextData.type === "Awb0PartElement")) {
                    for (var iy = 1; iy < subsVMOlist.length; iy++) {
                        var subVMO = subsVMOlist[iy];
                        plData.splice(insertIndex + 1, 0, subVMO);

                    }
                } else {
                    var oldPLData = plData.splice(insertIndex + 1, subsVMOlist.length - 1);
                }

            }

            dataSource.setPLData(plData);
            appCtxSvc.updatePartialCtx("vmContext.PLDataLoaded", true);
            dataSource.setFilterArray(plData);
            exports.callTableData();
            eventBus.publish('matrixTable1.plTable.reload');
            eventBus.publish("variantMatrixTable.plTable.reload");
            var prefrence = appCtxSvc.getCtx("preferences");
            if (prefrence.VM_Enable_Custom_Command["0"] === 'false') {
                prefrence.VM_Enable_Custom_Command["0"] = 'true';
            }
        }
    } else if (subsVMOlist.length === 1) {

        if (anchorObj.isExpanded) {
            plData.splice(insertIndex + 1, anchorObj.isExpanded);

            dataSource.setPLData(plData);
            appCtxSvc.updatePartialCtx("vmContext.PLDataLoaded", true);
            dataSource.setFilterArray(plData);
            exports.callTableData();
            eventBus.publish('matrixTable1.plTable.reload');
            eventBus.publish("variantMatrixTable.plTable.reload");
            var preference = appCtxSvc.getCtx("preferences");
            if (preference.VM_Enable_Custom_Command["0"] === 'false') {
                preference.VM_Enable_Custom_Command["0"] = 'true';
            }

            anchorObj.isExpanded = 0;
        }
    }
}

export default exports = {
    initializeContext,
    registerContext,
    loadOccsForPLData,
    expandForSKUHolder,
    doInflateSKUHolder,
    refreshMatrix,
    loopSKUHeadersForChildOccs,
    getChildOccsForParentOccs,
    getLocalizedMessage,
    getPLTableData,
    hideVariantFeature,
    scrollPositionFunction,
    FilterTableData,
    getOccurrentsForVM,
    getDataSource,
    doRefreshTable2AfterSave,
    getChildOccForSave,
    callTableData,
    doUpdateOccDataPLDataSingle,
    doUpdateOccDataPLDataSingleAfterEdit,
    processAddPartsAfterCheckEditInProgress,
    processNewColAfterEdit,
    processNewColumnForPL,
    processEditInProgress,
    changeViewModeInitializeContext,
    checkVMLicense,
    processColumnsAfterCut,
    resetVariantMatrix,
    doExportToExcel,
    performSort,
    resetVariantMatrixOnCkeckFlag,
    performSortAfterCheckEdit,
    useModuleVariantsInPL,
    FilterTableDataProceed,
    FilterTableDataOnEdit,
    escapeRegexSpecialChars,
    enableHighlights,
    resetVariantMatrixOnEdit,
    eventWrapperLoadOccsForHideShowRows,
    deregister,
    showAndHideItemConsumedOnVariantsCheckEdit,
    showSubstituteOnPLTable,
    doSKUFilterData,
    doSKUFilterDataOnEdit,
    doSKUFilterDataProceed,
    showAndHideItemConsumedOnVariantsAfterEdit,
    showAndHideItemNotConsumedOnVariantsCheckEdit,
    showAndHideItemNotConsumedOnVariantsAfterEdit,
    clearSearchText,
    eventListerForResetSearchFilter
};