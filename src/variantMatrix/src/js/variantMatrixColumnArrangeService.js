/**
 * @module js/variantMatrixColumnArrangeService
 *
 * @author : Ancy Mathai
 */

import vmPrepareDataService from 'js/variantMatrixPrepareDataService';
import treeTableDataService from 'js/treeTableDataService';
import vmService from 'js/variantMatrixService';
import awIconService from 'js/awIconService';
import _noty from 'js/NotyModule';
import eventBus from 'js/eventBus';
import appCtxSvc from 'js/appCtxService';
import _ from 'lodash';

const SEQUENCE_CONST = 50;
let exports = {};
    
/**
 * Gets the data structure for column arrangement information based on the provided mode.
 *
 * @param {string} mode - The mode to get the column arrangement data for. Supported modes are 'UnsavedSKUHeaderArragement' and 'SavedSKUHeaderArragement'.
 * @returns {object[]} The column arrangement data.
 *
 * @author : Ancy Mathai
 */
export let getDataStuctureForColumnArrangementInfo = (mode) => {
    var columnArrangements = [];
    let dataSource = getDataSource();
    switch (mode) {
        case 'UnsavedSKUHeaderArragement':
            columnArrangements = dataSource.getUnsavedSKUHeaderArragementData();
            break;
        case 'SavedSKUHeaderArragement':
            columnArrangements = dataSource.getSavedSKUHeaderArragementData();
            break;
        case 'SKUHeaderArrangementBeforeFilter':
            columnArrangements = dataSource.getSKUHeaderArrangementBeforeFilter();
            break;
        case 'SKUHeaderArrangementAfterFilterDiscard':
            columnArrangements = dataSource.getSKUHeaderArrangementAfterFilterDiscard();
            break;
        default:
            // Do nothing
            break;
    }
    return columnArrangements;
}

/**
 * Gets the data source for the variant matrix.
 * @returns {object} The data source for the variant matrix.
 *
 * @author : Ancy Mathai
 */
let getDataSource = function () {
    return vmPrepareDataService.getDataSource();
}

/**
 * Sets the data structure for column arrangement information based on the provided mode.
 *
 * @param {string} mode - The mode to set the column arrangement data for. Supported modes are 'UnsavedSKUHeaderArragement' and 'SavedSKUHeaderArragement'.
 * @param {object} columnArrangement - The column arrangement data to be set.
 *
 * @author : Ancy Mathai
 */
export let setDataStuctureForColumnArrangementInfo = (mode, columnArrangement) => {
    let dataSource = getDataSource();
    switch (mode) {
        case 'UnsavedSKUHeaderArragement':
            dataSource.setUnsavedSKUHeaderArragementData(columnArrangement);
            break;
        case 'SavedSKUHeaderArragement':
            dataSource.setSavedSKUHeaderArragementData(columnArrangement);
            break;
        case 'SKUHeaderArrangementBeforeFilter':
            dataSource.setSKUHeaderArrangementBeforeFilter(columnArrangement);
            break;
        case 'SKUHeaderArrangementAfterFilterDiscard':
            dataSource.setSKUHeaderArrangementAfterFilterDiscard(columnArrangement);
            break;
        default:
            // Do nothing
            break;
    }
}

/**
 * Enables or disables column moving for SKUs in a data provider.
 *
 * @param {object} data - The data object containing the new column configuration.
 * @param {object} dataProvider - The data provider object.
 * @param {boolean} enable - Indicates whether to enable or disable column moving.
 * @param {boolean} isCancelled - Indicates whether the column moving operation was cancelled.
 * @returns {object} An object containing the updated column configuration and column data.
 *
 * @author : Ancy Mathai
 */
export const enableDisableColumnMovingForSKUS = (data, dataProvider, enable, isCancelled) => {
    // Prepare column configuration
    dataProvider = prepareColumnConfigForSKUs(data, dataProvider, enable, isCancelled);

    // Update column properties and sequence
    const updatedData = updateColumnPropsAndSequence(data, dataProvider, enable);

    return {
        newColumnConfig: updatedData.newColumnConfig,
        columnConfig: updatedData.columnConfig,
        cols: updatedData.cols,
    };
};

/**
 * Prepares the column configuration for SKUs in a data provider.
 *
 * @param {object} data - The data object containing the new column configuration.
 * @param {object} dataProvider - The data provider object.
 * @param {boolean} enable - Indicates whether to enable or disable column moving.
 * @param {boolean} isCancelled - Indicates whether the column moving operation was cancelled.
 * @returns {object} The updated data provider object.
 *
 * @author : Ancy Mathai
 */
const prepareColumnConfigForSKUs = (data, dataProvider, enable, isCancelled) => {
    // Registering context to identify start of column moving for SKUs
    const eventName = enable ? 'skus.updateColumMovingContext' : 'skus.clearSkuColumMovingContext';
    eventBus.publish(eventName);

    // usecase: Disable column moving and store current sequence after column moving operation got saved
    const isSkuColumArrangementSaved = appCtxSvc.getCtx('isSkuColumArrangementSaved');
    const SkuColumArrangementSaved = getDataStuctureForColumnArrangementInfo('SavedSKUHeaderArragement');

    if (isSkuColumArrangementSaved && !SkuColumArrangementSaved?.length > 0) {
        setDataStuctureForColumnArrangementInfo('SavedSKUHeaderArragement', [...dataProvider.cols]);
    }

    // usecase: Disable column moving and restore prev sequence after column moving operation was cancelled
    if (SkuColumArrangementSaved?.length > 0 && isCancelled) {
        dataProvider.cols = [...SkuColumArrangementSaved];
    } else if (!SkuColumArrangementSaved?.length > 0 && isCancelled) {
        const sequence = dataProvider.columnConfig.columns.map((colId, index) => {
            const col = dataProvider.cols.find((c) => c.name === colId.name);
            return {
                ...col,
                startPosition: index * SEQUENCE_CONST
            };
        });
        dataProvider.cols = sequence;
    }
    setDataStuctureForColumnArrangementInfo('SavedSKUHeaderArragement', [...dataProvider.cols]);

    return dataProvider;
};

/**
 * Updates the column properties and node icon URLs for the provided columns and child nodes.
 *
 * @param {Object[]} propColumns - An array of column objects to update.
 * @param {Object[]} childNodes - An array of child node objects to update.
 * @param {boolean} enable - Indicates whether to enable or disable column moving.
 * @returns {void}
 *
 * @author : Ancy Mathai
 */
let updateColumnPropsAndNodeIconURLs = (propColumns, childNodes, enable) => {
    _.forEach(propColumns, function (col) {
        if (!col.typeName && col.associatedTypeName) {
            col.typeName = col.associatedTypeName;
        }
    });
    propColumns[0].enableColumnMoving = enable;
    propColumns[0].enableColumnResizing = !enable;

    _.forEach(childNodes, function (childNode) {
        childNode.iconURL = awIconService.getTypeIconFileUrl(childNode);
        treeTableDataService.updateVMODisplayName(childNode, propColumns[0].propertyName);
    });
}

/**
 * Updates the column properties and sequence for the provided data and data provider.
 *
 * @param {Object} data - The data object containing the new column configuration.
 * @param {Object} dataProvider - The data provider object.
 * @param {boolean} enable - Indicates whether to enable or disable column moving.
 * @returns {Object} - An object containing the updated column configuration and column data.
 *
 * @author : Ancy Mathai
 */
const updateColumnPropsAndSequence = (data, dataProvider, enable) => {
    // Update column properties and sequence
    if (dataProvider && data.newColumnConfig) {
        var propColumns = data.newColumnConfig.columns;
        updateColumnPropsAndNodeIconURLs(
            propColumns,
            dataProvider.getViewModelCollection().getLoadedViewModelObjects(), enable
        );
        data.newColumnConfig.columns = propColumns;
        dataProvider.columnConfig = data.newColumnConfig;
    }

    const updatedNewColumnConfig = data.newColumnConfig;

    const updatedColumnConfig = {
        columns: dataProvider.cols.map((colId) => {
            const col = dataProvider.columnConfig.columns.find((c) => c.name === colId.name);
            return {
                ...col,
                enableColumnMoving: enable,
                enableColumnResizing: !enable,
                enableColumnMenu: !enable,
            };
        }),
    };

    const updatedCols = dataProvider.cols.map((col) => ({
        ...col,
        enableColumnMoving: enable,
        enableColumnResizing: !enable,
        enableColumnMenu: !enable,
        startPosition: col.index * SEQUENCE_CONST,
    }));

    return {
      newColumnConfig: updatedNewColumnConfig,
        columnConfig: updatedColumnConfig,
        cols: updatedCols,
    };
};

/**
 * Stores unsaved arrangements for SKU header view model objects.
 *
 * @param {Object[]} arrangements - An array of SKU header view model objects representing the unsaved arrangements.
 * @returns {void}
 *
 * @author : Ancy Mathai
 */
export let storeUnsavedArrangements = (arrangements) => {
    const skuHeaderVMOs = getDataSource().getSKUHeaderVMOs();

    if (skuHeaderVMOs.length !== arrangements.length) {
        const result = skuHeaderVMOs.map((col) => {
            return {
                ...col
            };
        });

        setDataStuctureForColumnArrangementInfo('UnsavedSKUHeaderArragement', result);
    } else {
        setDataStuctureForColumnArrangementInfo('UnsavedSKUHeaderArragement', arrangements);
    }
}

/**
 * Generates an input object for updating the sequence of columns in a variant matrix.
 *
 * @param {Object[]} updatedColumns - An array of updated column objects, where each object has a `name` property.
 * @returns {Object[]} - An array of update objects, where each object contains the necessary information to update the sequence of a column in the variant matrix.
 *
 * @author : Ancy Mathai
 */
export const generateUpdateColumnSequenceInput = (updatedColumns, event) => {
    const skuHeaderVMOs = getDataSource().getSKUHeaderVMOs();
    const skuHeaderVMOsMap = new Map(
        skuHeaderVMOs.map((vmo) => [vmo.props.awb0Archetype.dbValues[0], vmo])
    );

    if(event?.postOperation === 'FILTER_COLUMNS') {
       setDataStuctureForColumnArrangementInfo('SKUHeaderArrangementBeforeFilter', updatedColumns);
    }
    const updateColumnSequenceSoaInput = updatedColumns.reduce(
        (acc, updatedColumn, currentIndex) => {
            const skuHeaderVMO = skuHeaderVMOsMap.get(updatedColumn.name) || skuHeaderVMOsMap.get(updatedColumn.props.awb0Archetype.dbValues[0]);

            if (skuHeaderVMO) {
                acc.push({
                    obj: {
                        uid: skuHeaderVMO.uid,
                        type: skuHeaderVMO.type,
                    },
                    viewModelProperties: [{
                        propertyName: "awb0Sequence",
                        dbValues: [(currentIndex * SEQUENCE_CONST).toString()],
                        uiValues: [(currentIndex * SEQUENCE_CONST).toString()],
                        intermediateObjectUids: [],
                        srcObjLsd: vmService.dateTo_GMTString(new Date()),
                        isModifiable: true,
                    }, ],
                    isPessimisticLock: false,
                    workflowData: {},
                });
            }

            return acc;
        },
        []
    );

    return updateColumnSequenceSoaInput;
};

/**
 * Generates an array of SKU header view model objects (VMOs) based on the provided configuration.
 *
 * @param {Object[]} skuheaderData - An array of existing SKU header VMOs.
 * @param {Object[]} ColumnConfig - An array of column configuration objects.
 * @returns {Object[]} - An array of SKU header VMOs arranged according to the provided configuration.
 * 
 * @author : Ancy Mathai
 */
let getUpdatedSkuHeaderData = (skuheaderData, ColumnConfig) => {
    const updatedSkuHeaderData = [];
    const skuheaderDataMap = new Map(skuheaderData.map(col => [col.props.awb0Archetype.dbValues[0], col]));
    if(ColumnConfig?.length > 0) {
        for (const colConfig of ColumnConfig) {
            const matchingCol = skuheaderDataMap.get(colConfig.name) ?? skuheaderDataMap.get(colConfig.props?.awb0Archetype?.dbValues?.[0]);
            if (matchingCol) {
                updatedSkuHeaderData.push(matchingCol);
            }
        }
    } 
    return updatedSkuHeaderData;
}


/**
 * Generates an array of SKU header view model objects (VMOs) All Operations.
 *
 * @param {Object[]} headerVMOs - An array of header VMOs.
 * @param {string} configKey - The key used to retrieve the column arrangement configuration.
 * @param {Object[]} ColumnConfig - An array of column configuration objects.
 * @returns {Object[]} - An array of SKU header VMOs arranged according to the provided configuration.
 *
 * @author : Ancy Mathai
 */
export let getHeaderDataArrangement = (headerVMOs, configKey, ColumnConfig) => {
    var skuheaderData = [];
    skuheaderData = getDataSource().getSKUHeaderVMOs()
    if (headerVMOs?.length > 0) {
        for (var nIx = 0; nIx < headerVMOs.length; nIx++) {
            var newHeaderVMO = headerVMOs[nIx];
            ColumnConfig.push(newHeaderVMO);
        }
        setDataStuctureForColumnArrangementInfo(configKey, ColumnConfig);
    }
    return getUpdatedSkuHeaderData(skuheaderData, ColumnConfig);;

}

/**
 * Generates an array of SKU header view model objects (VMOs) based on the provided configuration.
 *
 * @param {Object[]} headerVMOs - An array of header VMOs.
 * @returns {Object[]} - An array of SKU header VMOs arranged according to the provided configuration.
 *
 * @author : Ancy Mathai
 */
export let getSKUHeaderArrangementForOperations = (headerVMOs) => {
    var skuheaderData = getDataSource().getSKUHeaderVMOs();

    let arrangedColumnConfig = getDataStuctureForColumnArrangementInfo('UnsavedSKUHeaderArragement');
    let savedColumnConfig = getDataStuctureForColumnArrangementInfo('SavedSKUHeaderArragement');
    let filteredColumnConfig = getDataStuctureForColumnArrangementInfo('SKUHeaderArrangementAfterFilterDiscard');

    if(arrangedColumnConfig?.length === 0 && savedColumnConfig?.length !== 0 && appCtxSvc.getCtx('unsavedDataResetForFilter')?.length > 0 ) {
        arrangedColumnConfig = appCtxSvc.getCtx('unsavedDataResetForFilter');
    }
    
    if(appCtxSvc.getCtx("discardOperationPerformedOnFilterColumns")) {
        skuheaderData = getHeaderDataArrangement(headerVMOs, 'SKUHeaderArrangementAfterFilterDiscard', filteredColumnConfig);
        appCtxSvc.unRegisterCtx("discardOperationPerformedOnFilterColumns");
    } else if (arrangedColumnConfig?.length > 0) {
        skuheaderData = getHeaderDataArrangement(headerVMOs, 'UnsavedSKUHeaderArragement', arrangedColumnConfig);
    } else if (savedColumnConfig?.length > 0) {
        skuheaderData = getHeaderDataArrangement(headerVMOs, 'SavedSKUHeaderArragement', savedColumnConfig);
    }
    return skuheaderData;
}

// NEW_COLUMN
/**
 * Generates an array of SKU header view model objects (VMOs) based on the provided configuration.
 *
 * @param {Object[]} headerVMOs - An array of header VMOs.
 * @returns {Object[]} - An array of SKU header VMOs arranged according to the provided configuration.
 *
 * @author : Ancy Mathai
 */
export let getSKUColumMovingEnabledHeaderData = (headerVMOs) => {
    let skuheaderData = getSKUHeaderArrangementForOperations(headerVMOs);   
    if (appCtxSvc.getCtx('SkuColumMovingEnabled')) {
        eventBus.publish("matrixTable1.plTable.reload");
        eventBus.publish("variantMatrixTable.plTable.reload");
        eventBus.publish("skus.saveColumnRearrangeWithoutConfirmation", {
            postOperation: "NEW_COLUMN"
        });
    }
    return skuheaderData;
};

/**
 * Performs various operations on the variant matrix based on the provided parameters.
 *
 * @param {string} Operation - The type of operation to perform (e.g. "RESET", "SORT", "NEW_COLUMN", "NEW_PART", "FILTER", "HIDE_UNUSED", "FILTER_COLUMNS").
 * @param {string} searchValue - The search value for filtering.
 * @param {object} updatedNodes - The updated nodes for filtering.
 * @param {string} sortDirection - The sort direction for sorting.
 * @param {object} filterData - The filter data for filtering columns.
 * @returns {void}
 *
 * @author : Ancy Mathai
 */
let operationActions = (Operation, searchValue, updatedNodes, sortDirection, filterData) => {
    if (Operation == "RESET") {
        vmPrepareDataService.resetVariantMatrixOnCkeckFlag();
    } else if (Operation == "SORT") {
        vmPrepareDataService.performSortAfterCheckEdit(sortDirection);
    } else if (Operation == "NEW_COLUMN") {
        vmPrepareDataService.processNewColAfterEdit(getDataSource().getSKUHolder());
    } else if (Operation == "NEW_PART") {
        vmPrepareDataService.doUpdateOccDataPLDataSingleAfterEdit();
    } else if (Operation == "FILTER") {
        vmPrepareDataService.FilterTableDataProceed(searchValue, updatedNodes);
    } else if (Operation == "HIDE_UNUSED") {
        vmPrepareDataService.showAndHideItemConsumedOnVariantsAfterEdit();
    } else if (Operation == "HIDE_USED") {
        vmPrepareDataService.showAndHideItemNotConsumedOnVariantsAfterEdit();
    } else if (Operation == "FILTER_COLUMNS") {
        vmPrepareDataService.doSKUFilterDataProceed(filterData);
    }
}

/**
 * Sets the SKU header data for the filter column operation.
 *
 * @param {string} Operation - The type of operation to perform ("FILTER_COLUMNS").
 * @returns {void}
 *
 * @author : Ancy Mathai
 */
let setFilterColumnOperationSkuHeaderData = (Operation) => {
    if(Operation === 'FILTER_COLUMNS') {
        var skuheaderData = getDataSource().getSKUHeaderVMOs();
        let isColumArrangementSaved = appCtxSvc.getCtx('isSkuColumArrangementSaved');
        let skuHeaderArrangementBeforeFilter = getDataStuctureForColumnArrangementInfo('SKUHeaderArrangementBeforeFilter');
        if (isColumArrangementSaved && skuHeaderArrangementBeforeFilter?.length > 0) {
            appCtxSvc.registerCtx("unsavedDataResetForFilter", skuHeaderArrangementBeforeFilter);
        } else {
            appCtxSvc.registerCtx("unsavedDataResetForFilter", skuheaderData);
        }
    }
}

/**
 * Retrieves the appropriate filter data for the "FILTER_COLUMNS" operation based on the current state of the column arrangement.
 *
 * @param {string} Operation - The type of operation to perform ("FILTER_COLUMNS").
 * @param {object} filterData - The existing filter data.
 * @returns {object} The updated filter data for the "FILTER_COLUMNS" operation.
 * 
 * @author : Ancy Mathai
 */

let getFilterDataForFilterColumnOperation = (Operation, filterData) => {
    if(Operation == "FILTER_COLUMNS") {
        appCtxSvc.registerCtx("discardOperationPerformedOnFilterColumns", true);
        let savedColumnConfig = getDataStuctureForColumnArrangementInfo('SavedSKUHeaderArragement');
        let beforeFilteringColumnConfig = getDataStuctureForColumnArrangementInfo('SKUHeaderArrangementBeforeFilter');
        let filteredColumnConfig = getDataStuctureForColumnArrangementInfo('SKUHeaderArrangementAfterFilterDiscard');
        if(appCtxSvc.getCtx("searchResponseInfo")?.activeFilter?.length > 0) {
            filterData = getHeaderDataArrangement([], '', filteredColumnConfig);
        } else if(beforeFilteringColumnConfig?.length !== 0){
            filterData = getHeaderDataArrangement([], '', beforeFilteringColumnConfig);
        } else if(savedColumnConfig?.length !== 0){
            filterData =  getHeaderDataArrangement([], '', savedColumnConfig);
        } else{
            filterData = getDataSource().getSKUHeaderVMOs();
        }
    }
    return filterData;
}

/**
 * Handles the matrix controls on column rearrange operations.
 *
 * @param {string} Operation - The type of operation to perform (e.g. "RESET", "SORT", "NEW_COLUMN", "NEW_PART", "FILTER", "HIDE_UNUSED", "FILTER_COLUMNS").
 * @param {string} searchValue - The search value for filtering.
 * @param {object} updatedNodes - The updated nodes for filtering.
 * @param {string} sortDirection - The sort direction for sorting.
 * @param {object} filterData - The filter data for filtering columns.
 * @returns {void}
 *
 * @author : Ancy Mathai
 */
export let matrixControlsOnColumnRearrange = (Operation, searchValue, updatedNodes, sortDirection, filterData) => {
    let arrangedColumnConfig = getDataStuctureForColumnArrangementInfo('UnsavedSKUHeaderArragement');
    var buttonsArr = [];
    var button = {};
    let saveText = vmPrepareDataService.getLocalizedMessage("VMSave");
    let discardText = vmPrepareDataService.getLocalizedMessage("VMDiscard");
    button.addClass = "btn btn-notify", button.text = saveText, button.onClick = function ($noty) {
        $noty.close();
        if(arrangedColumnConfig?.length === 0){
            eventBus.publish("vm3.skus.cancelColumnRearrange");
        }else if (appCtxSvc.getCtx("SkuColumMovingEnabled") && Operation != "NEW_COLUMN") {
            eventBus.publish("skus.saveColumnRearrangeWithoutConfirmation", {
                postOperation: Operation
            });
        }
        return new Promise((resolve) => {
            setTimeout(() => {
                operationActions(Operation, searchValue, updatedNodes, sortDirection, filterData);
                resolve();
            }, 0);
        });

    }, buttonsArr.push(button)

    var button1 = {};
    button1.addClass = "btn btn-notify", button1.text = discardText, button1.onClick = function ($noty) {
        $noty.close();
        setFilterColumnOperationSkuHeaderData(Operation);
        setDataStuctureForColumnArrangementInfo('UnsavedSKUHeaderArragement',[]);
        if (appCtxSvc.getCtx("SkuColumMovingEnabled")) {
            eventBus.publish("vm3.skus.cancelColumnRearrange");
        }
        return new Promise((resolve) => {
            filterData = getFilterDataForFilterColumnOperation(Operation, filterData);            
            setTimeout(() => {
                if (appCtxSvc.getCtx("searchResponseInfo")?.activeFilters?.length > 0){
                    let filteredColumnConfig = getDataStuctureForColumnArrangementInfo('SKUHeaderArrangementAfterFilterDiscard');
                    filterData = getHeaderDataArrangement([], '', filteredColumnConfig);
                }
                operationActions(Operation, searchValue, updatedNodes, sortDirection, filterData);
                resolve();
            }, 0);
        });
    }, buttonsArr.push(button1);
    var errMsg = vmPrepareDataService.getLocalizedMessage("VMColumnArrangementInProgress");
    _noty.showWarning(errMsg, buttonsArr)

}

exports = {
    generateUpdateColumnSequenceInput,
    enableDisableColumnMovingForSKUS,
    storeUnsavedArrangements,
    getDataStuctureForColumnArrangementInfo,
    setDataStuctureForColumnArrangementInfo,
    getHeaderDataArrangement,
    getSKUColumMovingEnabledHeaderData,
    matrixControlsOnColumnRearrange,
    getSKUHeaderArrangementForOperations
};

export default exports;