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
 * @module js/variantTreeTableService
 */

import assert from 'assert';
import _appCtxSvc from 'js/appCtxService';
import _awColumnSvc from 'js/awColumnService';
import AwPromiseService from 'js/awPromiseService';
import _awTableSvc from 'js/awTableService';
import declUtils from 'js/declUtils';
import eventBus from 'js/eventBus';
import htmlUtil from 'js/htmlUtils';
import _occmgmtCellRenderingService from 'js/aceCellRenderingService';
import _occmgmtGetSvc from 'js/aceGetService';
import _occmgmtTreeLoadResultBuilder from 'js/aceTreeLoadResultBuilderService';
import _occmgmtTreeTableDataService from 'js/aceTreeTableDataService';
import _occmgmtStateHandler from 'js/occurrenceManagementStateHandler';
/* comment
import tableSvc from 'js/published/splmTablePublishedService';
*/
import _selectionSvc from 'js/selection.service';
import _tcVmoService from 'js/tcViewModelObjectService';
import _variantDataSvc from 'js/variantMatrixTable2DataService';
import _viewModelObjectSvc from 'js/viewModelObjectService';
import _ from 'lodash';
import _dataManagementSvc from 'soa/dataManagementService';
import _cdmSvc from 'soa/kernel/clientDataModel';

'use strict';

/**
 * {Boolean} TRUE if certain properties and/or events should be logged during occurrence loading.
 */
var _debug_logOccLoadActivity = false;

var _sortCriteria = null;

/**
 * Map from pci uid to "stableId" of nodes that are in expanded state
 */
var _pciToExpandedNodesStableIdsMap;

/**
 * 
 */
var _mapCtxToLoadResult = {
    productContextInfo: "pciModelObject",
    openedElement: "openedModelObject",
    topElement: "topModelObject",
    sublocationAttributes: "sublocationAttributes",
    searchFilterCategories: "filter.searchFilterCategories",
    searchFilterMap: "filter.searchFilterMap",
    requestPref: "requestPref",
    configContext: "configContext"
};

var IModelObject = function (uid, type) {
    this.uid = uid;
    this.type = type;
};
var exports = {};

/**
 * Loads data in a special way to support DCP. Since getOcc6 doesn't support DCP yet, populate data provider by
 * getting UIDs from getOcc6 and props from getVMProps. This is the same as the tree pattern.
 * 
 * Note: This method assumes there is a single argument object being passed to it and that this object has the
 * following property(ies) defined in it.
 * <P>
 * {TreeLoadInput} treeLoadInput - An Object with details for this action for what to load. The object is
 * usually the result of processing the 'inputData' property of a DeclAction based on data from the current
 * DeclViewModel on the $scope). The 'pageSize' properties on this object is used (if defined).
 * <P>
 * {ListLoadInput} listLoadInput - An Object with details for this action for what to load.
 * 
 * @return {Promise} Promise resolves with the resulting ListLoadResult object.
 */

export let loadTableData = function () {
    assert(arguments.length === 1, 'Invalid argument count');
    assert(arguments[0].treeLoadInput, 'Missing argument property');
    assert(arguments[0].listLoadInput, 'Missing argument property');
    assert(arguments[0].contextKey, 'Missing argument property : contextKey');
    //var hideTableRow = _variantDataSvc.unUsedRowData();
    var gridOptions = arguments[0].gridOptions;
    var revisionRuleUid = arguments[0].revisionRuleId;
    var effectivityDate = arguments[0].effectivityDate;
    var sortingOrder = arguments[0].sortingOrder;
    var soaInput = exports.getDefaultSoaInput(revisionRuleUid, effectivityDate, sortingOrder);

    var treeLoadInput = _transformTableInput(arguments[0].treeLoadInput, arguments[0].listLoadInput);
    var contextKey = arguments[0].contextKey;
    var declViewModel = arguments[0].declViewModel;

    var contextState = {  //TBD Change
        occContext: _appCtxSvc.ctx[contextKey],
        viewKey: contextKey,
        key: contextKey
    };
    contextState.occContext["viewKey"] = contextKey; //TBD
    contextState["context"] = {
        requestPref: {}
    }; //TBD

    if(_.isUndefined(contextState.occContext.transientRequestPref)) {
        contextState.occContext["transientRequestPref"] = {}; //TBD
    }
    

    if (contextState.occContext.currentState.c_uid) { //TBD Change
        treeLoadInput.isFocusedLoad = true;
    }

    if (arguments[0].sortCriteria) {
        if (!_.eq(arguments[0].sortCriteria, _sortCriteria)) {
            _sortCriteria = arguments[0].sortCriteria;
            treeLoadInput.retainTreeExpansionStates = true;
        }
    }

    treeLoadInput.sortCriteria = _sortCriteria;
    treeLoadInput.gridOptions = gridOptions;
    treeLoadInput.subPanelContext = {
        occContext: _appCtxSvc.ctx[contextKey]
    }
    treeLoadInput.loadIDs = {  //TBD Change
        uid:contextState.occContext.currentState.uid
    };

    /**
     * Call getOcc to get first column data
     */
    return _occmgmtGetSvc.getOccurrences(treeLoadInput, soaInput, contextState)
        .then(
            function (getOccResponse) {
                if (!declViewModel.isDestroyed()) {
                    _appCtxSvc.updatePartialCtx("occmgmtContext.currentState.pci_uid",getOccResponse.rootProductContext.uid);

                    return exports.loadFeaturesFromPCI(getOccResponse.rootProductContext).then(function () {

                        /**
                    * treeLoadResult is not quite what we want in the table case though so we use the good part
                    * and replace the ViewModelTreeNodes with VMOs
                    * <P>
                    * Create a new node for each 'child' occurrence in the response.
                    */
                        // var treeLoadResult = _processGetOccurrencesResponse(treeLoadInput, getOccResponse,
                        // contextState);
                        var uwDataProvider = {   //TBD
                            selectionModel: declViewModel.selectionModels.VMSelectionModel
                        }

                        var treeLoadResult = _occmgmtTreeLoadResultBuilder.processGetOccurrencesResponse(treeLoadInput, getOccResponse,
                            contextState, declViewModel, uwDataProvider, soaInput, contextState);

                        //SPComment
                        contextState.occContext.currentState = treeLoadResult.currentState;
                        declViewModel.dispatch( { path: 'data.occContext',   value: contextState.occContext } );
                        
                        //treeLoadResult.occContext = contextState.occContext;
                        
                        //declViewModel.dispatch( { path: 'subPanelContext.occContext',   value: contextState.occContext } );

                        if (treeLoadInput.gridOptions) {
                            treeLoadInput.gridOptions.useExternalSorting = _isSortingSupported(contextState);
                        }

                        var childNodes = treeLoadResult.childNodes;

                        var occTable1Data = [];
                        var tdata = getOccResponse.parentChildrenInfos[0].childrenInfo; //TBD getOccResponse.occurrences;
                        var hideTableRow = _variantDataSvc.unUsedRowData();  //_variantDataSvc.unUsedRowData();  TBD
                        // eventBus.subscribe('cdm.hideRow',function(data){
                        //      hideTableRow = data.hideRow;
                        // })
                        for (var td = 0; td < tdata.length; td++) {
                            var flag = 0;
                            for (var sd = 0; sd < hideTableRow.length; sd++) {
                                if (tdata[td].occurrenceId === hideTableRow[sd].uid) {
                                    var flag = 1;
                                }
                            }
                            if (flag === 0) {
                                occTable1Data.push(tdata[td]);
                            }
                        }
                        var childOccInfos = occTable1Data || [];

                        var childVMOs = [];

                        for (var childNdx = 0; childNdx < childOccInfos.length; childNdx++) {
                            var childOcc = childOccInfos[childNdx];

                            var basicMO = {
                                uid: childOcc.occurrenceId
                            };

                            var childNode = childNodes[childNdx];

                            var vmo = _viewModelObjectSvc.constructViewModelObjectFromModelObject(basicMO, 'Edit');

                            vmo.levelNdx = 0;

                            // Adding check for flat display to fix the problem of entire assembly being loaded on switching to Flat mode.
                            // This will sync the behavior with AW 3.3 and not fix the root cause.
                            // To fix the root cause a more involved fix will be required from RM, CFx and may be ACE teams.
                            if (!declUtils.isNil(childNode.incompleteHead) &&
                                !contextState.context.isInFlatDisplay) {
                                vmo.incompleteHead = childNode.incompleteHead;
                            }

                            if (!declUtils.isNil(childNode.incompleteTail)) {
                                vmo.incompleteTail = childNode.incompleteTail;
                            }

                            childVMOs.push(vmo);
                        }

                        // prepare prop request
                        var propertyLoadContext = {
                            clientScopeURI: _appCtxSvc.ctx.sublocation.clientScopeURI,
                            clientName: 'AWClient'
                        };

                        return _getProperties(getOccResponse, treeLoadResult, childVMOs, propertyLoadContext,
                            contextKey, declViewModel);


                    });
                }
            });
};

/**
 * Transform input so it can be used as treeLoadInput. Add parent/rootNode and addAfter
 * 
 * @param {TreeLoadInput} treeLoadInput - input object for finding the tree data
 * @param {ListLoadInput} listLoadInput - input object for finding the table data
 * 
 * @return {TreeLoadInput} modified input sufficient for tree load.
 */
function _transformTableInput(treeLoadInput, listLoadInput) {

    // copy over addAfter setting
    treeLoadInput.addAfter = listLoadInput.addAfter;

    // Create a 'straw' parent node to use just in case.
    var parentNodeIn = {
        nodeId: 'top',
        nodeType: 'rootType',
        displayName: 'top',
        levelNdx: -1,
        childNdx: 0
    };

    if (treeLoadInput.parentUid) {
        var rootModelObj = _cdmSvc.getObject(treeLoadInput.parentUid);

        if (rootModelObj) {
            parentNodeIn.nodeId = rootModelObj.uid;
            parentNodeIn.nodeType = rootModelObj.type;

            if (rootModelObj.props.object_string) {
                parentNodeIn.displayName = rootModelObj.props.object_string.uiValues[0];
            }
        }
    }

    // set parentNode and rootNode
    treeLoadInput.parentNode = treeLoadInput.rootNode = _awTableSvc.createViewModelTreeNode(
        parentNodeIn.nodeId, parentNodeIn.nodeType, parentNodeIn.displayName, parentNodeIn.levelNdx,
        parentNodeIn.childNdx, null);

    return treeLoadInput;
}

export let getDefaultSoaInput = function (revisionRuleUid, effectivityDate, sortingOrder) {
    return {
        inputData: {
            config: {
                "effectivityDate": effectivityDate,
                "unitNo": -1,
                "revisionRule": {
                    "uid": revisionRuleUid,
                    "type": "RevisionRule"
                }
            },
            cursor: {},
            focusOccurrenceInput: {},
            filter: {},
            requestPref: {},
            sortCriteria: {
                "propertyName": "awb0DisplayedName",
                "sortingOrder": sortingOrder
            }
        }
    };
};

let _isSortingSupported = function(contextState) {
    if(null == contextState.context.currentState) {
        return false;
    }
    var productContextInfo = _cdmSvc.getObject(contextState.context.currentState.pci_uid);
    var supportedFeatures = _occmgmtStateHandler.getSupportedFeaturesFromPCI(productContextInfo);

    if (supportedFeatures && supportedFeatures.Awb0SortFeature) {
        return true;
    }

    return false;
}

let _getProperties = function(getOccResponse, treeLoadResult, updatedNodes, propertyLoadContext, contextKey,
    declViewModel) {
    // make prop request
    return _tcVmoService.getTableViewModelProperties(updatedNodes, propertyLoadContext).then(
        function(propsResponse) {
            if (!declViewModel.isDestroyed()) {
                if (propsResponse) {
                    // munge columns and include on result
                    var propColumns = propsResponse.output.columnConfig.columns;
                    // TEMP Fix : split occurrence
                    for (var ix = 0; ix < propColumns.length; ix++) {
                        var strElementName = propColumns[ix].propertyName;
                        if (strElementName === "awb0DisplayedName") {
                            propColumns[ix].associatedTypeName = "Awb0ConditionalElement";
                            propColumns[ix].propertyName = "awb0ArchetypeRevName";
                            propColumns[ix].displayName = "Element Name";
                        }
                    }

                    var propColumns = propsResponse.output.columnConfig.columns;
                    // first column is special here
                    propColumns[0].isTableCommand = true;

                    _occmgmtCellRenderingService.addCellClass(propColumns);
                    // setOccmgmtCellTemplate( propColumns );

                   //TBD _occmgmtTreeTableDataService.updateColumnPropsAndNodeIconURLs(propColumns, updatedNodes, _appCtxSvc.ctx[contextKey]);
                    _occmgmtTreeTableDataService.setOccVisibility(updatedNodes);
                    //TBD exports.setOccmgmtCellTemplate(propColumns);

                    _appCtxSvc.updatePartialCtx('variantMatrixLoadedColumns', propColumns);

                    // TEMP END : split occurrence
                    //_updateColumnPropsAndNodeIconURLs( propColumns, updatedNodes, contextKey );
                    //  _addCellClass( propColumns );
                }

                _resetContextStatesAndUpdateCommandContext(contextKey);

                /**
                 * Construct action response object setting all the occ specific properties.
                 */
                treeLoadResult.openedObject = treeLoadResult.openedModelObject;
                treeLoadResult.columnConfig = propsResponse ? propsResponse.output.columnConfig : {};
                treeLoadResult.updatedNodes = updatedNodes;
                treeLoadResult.cursorObject = getOccResponse.cursor;
                return {
                    "tableLoadResult": treeLoadResult
                };
            }
        });

} 
let _resetContextStatesAndUpdateCommandContext = function(contextKey) {
    _appCtxSvc.ctx[contextKey].retainTreeExpansionStates = false;
    _appCtxSvc.updatePartialCtx(contextKey + '.treeLoadingInProgress', false);
    _selectionSvc.updateCommandContext();
}

export let loadFeaturesFromPCI = function( productContextInfo ) {

    if( productContextInfo && productContextInfo.props ) {
        var supportedFeaturesObjects = productContextInfo.props.awb0SupportedFeatures;

        if( supportedFeaturesObjects ) {
            for( var supportedFeatureObject = 0; supportedFeatureObject < supportedFeaturesObjects.dbValues.length; supportedFeatureObject++ ) {
                
                var featureObject = _cdmSvc.getObject( supportedFeaturesObjects.dbValues[ supportedFeatureObject ] );

                if( featureObject.type === 'Awb0FeatureList' ) {
                    var uids = [supportedFeaturesObjects.dbValues[ supportedFeatureObject ]];
                    var propsToLoad = ['awb0NonModifiableFeatures','awb0AvailableFeatures'];

                    return _dataManagementSvc.getProperties(uids, propsToLoad).then(function () {
                        
                        eventBus.publish( 'occDataLoadedEvent', {
                            dataProviderActionType: 'activateWindow'
                        });
                        eventBus.publish( 'aceActiveContextChanged');
                    });
                }
            }
        }
        else
        {
            var uids1 = [productContextInfo.uid];
            var propsToLoad1 = ['awb0SupportedFeatures'];

            return _dataManagementSvc.getProperties(uids1, propsToLoad1).then(function () {
                        
                var supportedFeaturesObjects1 = productContextInfo.props.awb0SupportedFeatures;

                if( supportedFeaturesObjects1 ) {
                    for( var supportedFeatureObject1 = 0; supportedFeatureObject1 < supportedFeaturesObjects1.dbValues.length; supportedFeatureObject1++ ) {
                        
                        var featureObject1 = _cdmSvc.getObject( supportedFeaturesObjects1.dbValues[ supportedFeatureObject1 ] );
        
                        if( featureObject1.type === 'Awb0FeatureList' ) {
                            var uids2 = [supportedFeaturesObjects1.dbValues[ supportedFeatureObject1 ]];
                            var propsToLoad2 = ['awb0NonModifiableFeatures','awb0AvailableFeatures'];
        
                            return _dataManagementSvc.getProperties(uids2, propsToLoad2).then(function () {
                                
                                eventBus.publish( 'occDataLoadedEvent', {
                                    dataProviderActionType: 'activateWindow'
                                });
                                eventBus.publish( 'aceActiveContextChanged');
                            });
                        }
                    }
                }       
            });
        }
    }

};

var _rowMarkupRenderer = {
    action: function( column, vmo, tableElem ) {
       // comment var cellContent = tableSvc.createElement( column, vmo, tableElem );
        // No green line for tracked property changes in context of absolute occurrence
        var isPropChgAddCol = false;
        if( vmo.propChangeWithAdd === true ) {
            var absProps = vmo.props.awb0MarkupPropertyNames ? vmo.props.awb0MarkupPropertyNames.dbValues : undefined;
            if( absProps !== undefined && absProps.length > 0 && absProps.indexOf( column.field ) >= 0 ) {
                isPropChgAddCol = true;
            }
        }
        if( vmo.isAdded ) {
            if( isPropChgAddCol === false ) {
               // comment cellContent.classList.add( 'aw-grid-markup-added' );
            }
        } else {
            //Control will come here if other condition met. No need to evaluate condition twice.
           //comment cellContent.classList.add( 'aw-grid-markup-deleted' );
        }

        // comment return cellContent;
    },
    condition: function( column, vmo ) {
        return vmo.isAdded || vmo.isDeleted && column.name !== 'Awb0ConditionalElement.awb0PendingAction';
    },
    name: 'rowMarkupRenderer'
};

var _staleElementRenderer = {
    action: function( column, vmo, tableElem ) {
       //comment return tableSvc.createElement( column, vmo, tableElem );
    },
    condition: function( column, vmo ) {
        return vmo.isStale;
    },
    name: 'staleElementRenderer'
};

/**
 * Table Command Cell Renderer for VM Matrix
 */
var _cmdCellRender = {
    action: function(column, vmo, tableElem) {
       //comment var cellContent = tableSvc.createElement( column, vmo, tableElem );
        var vm3QualifyProductLine = _appCtxSvc.getCtx("vmQualifyProductLine");
        if (!_.isUndefined(vmo.modelType)) {
            if (vmo.modelType.typeHierarchyArray.indexOf('Awb0Element') > -1 && vmo.props.vm3_substitute_list && vmo.props.vm3_substitute_list.dbValue.length > 0) {
                //cellContent.appendChild(_awSPLMTableCellRendererFactory.createCellCommandElement(column, vmo, tableElem));
            }
            if (vmo.modelType.typeHierarchyArray.indexOf('Awb0Element') > -1 && (vm3QualifyProductLine.indexOf(vmo.props.awb0UnderlyingObjectType.dbValue) > -1)) {
               //cellContent.appendChild(_awSPLMTableCellRendererFactory.createCellCommandElement(column, vmo, tableElem));
            }
        }

        // comment return cellContent;
    },
    condition: function(column) {
        return column.isTableCommand === true;
    }
};

var _iconCellRenderer = function(){
    return {
        action: function( column, vmo, tableElem ) {
        //comment    var cellContent = htmlUtil.createElement( 'div', tableSvc.CLASS_WIDGET_TABLE_CELL_TEXT );
        //comment   cellContent.classList.add( tableSvc.CLASS_TABLE_CELL_TOP );
            var cellDispValue = _.get( vmo, 'props.' + column.field + '.uiValue' );

            if( cellDispValue ) {
              //comment   cellContent.textContent = cellDispValue;
               //comment cellContent.title = cellDispValue;
            }
           //comment tableElem.classList.add( tableSvc.CLASS_TABLE_CELL_TOP_DYNAMIC );
            // comment cellContent.classList.add( tableSvc.CLASS_WIDGET_TABLE_CELL_TEXT_DYNAMIC );
            //comment cellContent.classList.add( 'aw-workflow-requiredParticipantText' );
            //comment cellContent.classList.add( 'sw-errorText' );
            //comment return cellContent;
        },
        condition: function( column, vmo ) {
            // Check if VMO is not null and contains isRequiredParticipant and column field is participantValue
            // then only return true as we need to show custom renderer for that column
            return vmo && vmo.isRequiredParticipant && column && column.field === 'participantValue';
        }
    };
};

/* Set cell template for column definitions
* @param {Object} columnDefs - Column definitions on which cell class function is to be registered
*/
export let setOccmgmtCellTemplate = function(columnDefs) {
   for (var index = 0; index < columnDefs.length; index++) {
       var column = columnDefs[index];
       column.cellTemplate = getCellTemplate(column);
       column.cellRenderers = [];
       column.cellRenderers.push(_rowMarkupRenderer);
       column.cellRenderers.push(_staleElementRenderer);
       if (_appCtxSvc.ctx.cellClass &&
           _appCtxSvc.ctx.cellClass.pltablePropRender) {
           column.cellRenderers.push(_appCtxSvc.ctx.cellClass.pltablePropRender);
       }
       if (column.isTableCommand) {
           column.cellRenderers.push(_cmdCellRender);
           column.iconCellRenderer = _iconCellRenderer;
       }
   }
};

/**
 * Get cell template with ng-class attribute.
 * @param {Object} columnDef - Column definition on which cell template is needed.
 * @returns {String} - Cell template string.
 */
function getCellTemplate(columnDef) {
    var occmgmtNgClassTemplate = getOccmgmtNgClassTemplate();
    if (columnDef.isTreeNavigation) {
        return '<aw-treetable-command-cell' + occmgmtNgClassTemplate + 'class="aw-jswidgets-tablecell" ' + //
            'prop="row.entity.props[col.field]" vmo="row.entity" ' + //
            'commands="col.colDef.commands" anchor="col.colDef.commandsAnchor" rowindex="rowRenderIndex" row="row" />';
    } else if (columnDef.isTableCommand) {
        return '<aw-table-command-cell' + occmgmtNgClassTemplate + 'class="aw-jswidgets-tablecell" ' + //
            'prop="row.entity.props[col.field]" vmo="row.entity" ' + //
            'commands="col.colDef.commands" anchor="col.colDef.commandsAnchor"  ' + //
            'modifiable="{{col.colDef.modifiable}}" rowindex="rowRenderIndex" row="row" />';
    }
    return '<aw-table-cell' + occmgmtNgClassTemplate + 'class="aw-jswidgets-tablecell" ' + //
        'prop="row.entity.props[col.field]" hint="{{col.colDef.renderingHint}}" ' + //
        'parameter-map="col.colDef.parameters" modifiable="{{col.colDef.modifiable}}" rowindex="rowRenderIndex" />';
}

/**
 * Get Ng Class attribute template.
 * @returns {String} - Ng class attribute template string.
 */
function getOccmgmtNgClassTemplate() {
    return ' ng-class={"aw-grid-markup-added":row.entity.isAdded,"aw-grid-markup-deleted":row.entity.isDeleted,"aw-occmgmtjs-stale":row.entity.isStale} ';
}

/**
 * @param {Object} uwDataProvider - An Object (usually a UwDataProvider) on the DeclViewModel on the $scope this
 *            action function is invoked from.
 * 
 * @return {Promise} A Promise that will be resolved with the requested data when the data is available.
 * 
 * <pre>
 * {
 *     columnInfos : {AwTableColumnInfoArray} An array of columns related to the row data created by this service.
 * }
 * </pre>
 */
export let loadTableFirstColumn = function(uwDataProvider) {
    var deferred = AwPromiseService.instance.defer();

    var awColumnInfos = [];

    awColumnInfos.push(_awColumnSvc.createColumnInfo({
        name: "awb0DisplayedName",
        displayName: "...",
        typeName: "String",
        width: 220,
        isTableCommand: true,
        enableColumnMoving: false
    }));

    uwDataProvider.columnConfig = {
        "columns": awColumnInfos
    };

    deferred.resolve({
        "columnInfos": awColumnInfos
    });

    return deferred.promise;
};

export default exports = {
    loadTableData,
    getDefaultSoaInput,
    loadFeaturesFromPCI,
    setOccmgmtCellTemplate,
    loadTableFirstColumn
};
