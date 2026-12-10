/**
 * variantMatrixDataSourceService factory
 *
 * @module js/variantMatrixDataSourceService
 */

'use strict';



class VariantMatrixDataSourceService {
    constructor(dataSource) {
        var _self = this;

        var _PLdataProvider = null;
        var _PLItemRevision = null;
        var _contextObj = null;
        var _SKUHolder = null;
        var _SKUHeaderVMOs = [];
        var _SKUColVMOs = [];
        var _SKUColOccs = [];
        var _PLData = null;
        var _secondTableDataMap = {};
        var _headerResForSave = {};
        var _serverThreadLength = 0;
        var _jsonData = null;
        var _processingChildOccsCount = 0;
        var _filterFlag = false;
        var _editFlag = false;
        var _pasteInProgress = true;
        var _editInProgress = false;
        var _skuFilteredHeader = [];
        var _SKUFilteredHeaderVMOs = [];
        var _SKUHeaderArrangementSaved = [];
        var _SKUHeaderArrangementUnsaved = [];
        var _SKUHeaderArrangementBeforeFilter = [];
        var _SKUHeaderArrangementAfterFilterDiscard = [];
        var _filterData = [];
        var _saveErrorStack = [];
        var _visibleColumns = [];
        var _sortDirection = null;
        var _displayNameMap = {};
        var _cellProperty = null;
        var _saveAsInprogress = false;
        var _UpdatedPlData = [];
        var _productContext = null;
        var _MatrixDataProvider = null;

        var _setvariantMatrixDataSourceService = function (dataSource) {
            _PLItemRevision = dataSource.PLItemRevision;
        };

        _self._setvariantMatrixPLDataProvider = function (PLdataProvider) {
            _PLdataProvider = PLdataProvider;
            _PLData = _PLdataProvider.tableLoadResult.updatedNodes;

            for (var ix = 0; ix < _PLData.length; ix++) {
                //touch all show children
                if (_PLData[ix].type === "Awb0DesignElement") {

                    _PLData[ix].props.awb0NumberOfChildren.dbValue = 0;
                }
            }


        };

        _self.setPLData = function (plData) {
            _PLData = plData;
            if(_PLData?.length > 0) {
                for (var ix = 0; ix < _PLData.length; ix++) {
                    //touch all show children
                    if (_PLData[ix].type === "Awb0DesignElement") {

                        _PLData[ix].props.awb0NumberOfChildren.dbValue = 0;
                    }
                }
            }
        };

        _self.setMatrixDataProvider = function (matrixDataProvider) {
            _MatrixDataProvider = matrixDataProvider;
        };

        _self.getMatrixDataProvider = function () {
            return _MatrixDataProvider;
        };

        _self.setProductContext = function (pc) {
            _productContext = pc;
        };

        _self.setProductContext = function (pc) {
            _productContext = pc;
        };


        _self.setFilteredHeaderData = function (filteredHeaderData) {
            _SKUFilteredHeaderVMOs = filteredHeaderData;
        };

        _self.setSavedSKUHeaderArragementData = function (HeaderArrangementData) {
            _SKUHeaderArrangementSaved = HeaderArrangementData;
        };

        _self.setUnsavedSKUHeaderArragementData = function (HeaderArrangementData) {
            _SKUHeaderArrangementUnsaved = HeaderArrangementData;
        };

        _self.setSKUHeaderArrangementBeforeFilter = function (HeaderArrangementData) {
            _SKUHeaderArrangementBeforeFilter = HeaderArrangementData;
        }

        _self.setSKUHeaderArrangementAfterFilterDiscard = function (HeaderArrangementData) {
            _SKUHeaderArrangementAfterFilterDiscard = HeaderArrangementData;
        }

        _self.resetSaveErrorStack = function () {
            _saveErrorStack = [];
        };

        _self.pushSaveErrorStack = function (err) {
            _saveErrorStack.push(err);
        };

        _self.getErrorStack = function () {
            return _saveErrorStack;
        };

        _self.getFilteredHeaderData = function () {
            return _SKUFilteredHeaderVMOs;
        };

        _self.getSavedSKUHeaderArragementData = function () {
            return _SKUHeaderArrangementSaved;
        };

        _self.getUnsavedSKUHeaderArragementData = function () {
            return _SKUHeaderArrangementUnsaved;
        };

        _self.getSKUHeaderArrangementBeforeFilter = function () {
            return _SKUHeaderArrangementBeforeFilter;
        }

        _self.getSKUHeaderArrangementAfterFilterDiscard = function () {
            return _SKUHeaderArrangementAfterFilterDiscard;
        }

        _self.getPLData = function () {
            return _PLData;
        };

        _self.getPLRevision = function () {
            return _PLItemRevision;
        };

        _self.getPLdataProvider = function () {
            return _PLdataProvider;
        };

        _self.getProductContext = function () {
            return _productContext;
        };

        _self.setEditFlag = function (editFlag) {
            _editFlag = editFlag;
        };

        _self.getEditFlag = function () {
            return _editFlag;
        };

        _self.setUpdatedPlData = function (UpdatedPlData) {
            _UpdatedPlData = UpdatedPlData;
        };

        _self.getUpdatedPlData = function () {
            return _UpdatedPlData;
        };

        _self.setdisplayNameMap = function (dataMap) {
            _displayNameMap = dataMap;
        };

        _self.getdisplayNameMap = function () {
            return _displayNameMap;
        };

        _self.setFilterArray = function (filterData) {
            _filterData = filterData;
        };

        _self.getFilterArray = function () {
            return _filterData;
        };

        _self.setSortDirection = function (sortDirection) {
            _sortDirection = sortDirection;
        };

        _self.getSortDirection = function () {
            return _sortDirection;
        };

        _self.setPasteInProgress = function (pasteInProgress) {
            _pasteInProgress = pasteInProgress;
        };

        _self.getPasteInProgress = function () {
            return _pasteInProgress;
        };

        _self.setSaveAsInprogress = function (saveAsInprogress) {
            _saveAsInprogress = saveAsInprogress;
        };

        _self.getSaveAsInprogress = function () {
            return _saveAsInprogress;
        };

        _self.setEditInProgress = function (editInProgress) {
            _editInProgress = editInProgress;
        };

        _self.getEditInProgress = function () {
            return _editInProgress;
        };

        _self.setSKUHolder = function (skuHolder) {
            _SKUHolder = skuHolder;
        };
        _self.setContextObj = function (contextObj) {
            _contextObj = contextObj;
        };
        _self.getContextObj = function () {
            return _contextObj;
        };

        _self.getSKUHolder = function () {
            return _SKUHolder;
        };

        _self.updateSKUHeaderVMOs = function (skuHeaderVMOS) {
            _SKUHeaderVMOs = skuHeaderVMOS;
        };

        _self.getSKUHeaderVMOs = function () {
            return _SKUHeaderVMOs;
        };

        _self.setSkudataForFilter = function (skuFilteredHeader) {
            _skuFilteredHeader = skuFilteredHeader;
        };

        _self.getSkudataForFilter = function () {
            return _skuFilteredHeader;
        };

        _self.setHeadersBeingUpdate = function (headerResForSave) {
            _headerResForSave = headerResForSave;
        };

        _self.setInProgressChildOccExpantion = function (processingChildOccsCount) {
            _processingChildOccsCount = processingChildOccsCount;
        };

        _self.setNoOfServerThreadsInitiated = function (serverThreadLength) {
            _serverThreadLength = serverThreadLength;
        };

        _self.setJSONData = function (jsonData) {
            _jsonData = jsonData;
        };

        _self.getJSONData = function () {
            return _jsonData;
        };

        _self.getHeadersBeingUpdate = function () {
            return _headerResForSave;
        };

        _self.getNoOfServerThreadsInitiated = function () {
            return _serverThreadLength;
        };

        _self.getNoOfgetOccThreadsInitiated = function () {
            return _processingChildOccsCount;
        };

        _self.pushSKUColumnVMOs = function (colVMOs) {
            _SKUColVMOs.push(colVMOs);
        };

        _self.pushSKUColumnOccs = function (colOccs) {
            _SKUColOccs.push(colOccs);
        };

        _self.getSKUColVMOs = function () {
            return _SKUColVMOs;
        };

        _self.getSKUColOccs = function () {
            return _SKUColOccs;
        };

        _self.setVisibleColumns = function (columns) {
            _visibleColumns = columns;
        };

        _self.getVisibleColumns = function () {
            return _visibleColumns;
        };

        _self.replaceColData = function (headerVmos) {
            _SKUColVMOs = headerVmos;
        };

        _self.setSecondTableDataMap = function (dataMap) {
            _secondTableDataMap = dataMap;
        };

        _self.setFilterFlag = function (value) {
            _filterFlag = value;
        };

        _self.getFilterFlag = function () {
            return _filterFlag;
        };

        _self.getSecondTableDataMap = function () {
            return _secondTableDataMap;
        };

        _self.setcellProperty = function (property) {
            _cellProperty = property;
        };

        _self.getcellProperty = function () {
            return _cellProperty;
        };

        _setvariantMatrixDataSourceService(dataSource);
    }
}

var exports = {};

export let createNewVariantMatrixDataSource = function(dataSource) {
    return new VariantMatrixDataSourceService(dataSource);
};

export default exports = {
    createNewVariantMatrixDataSource
};