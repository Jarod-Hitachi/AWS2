// Copyright (c) 2022 Siemens

/**
 * @module js/pca0ConstraintsDisplayService
 */
import appCtxService from 'js/appCtxService';
import assert from 'assert';
import cdm from 'soa/kernel/clientDataModel';
import { constants as veConstants } from 'js/pca0VariabilityExplorerConstants';
import pca0CommonConstants from 'js/pca0CommonConstants';
import pca0CommonUtils from 'js/pca0CommonUtils';
import pca0Constants from 'js/Pca0Constants';
import pca0GridAuthoringService from 'js/pca0GridAuthoringService';
import pca0RendererService from 'js/pca0RendererService';
import pca0VariabilityTreeDisplayService from 'js/Pca0VariabilityTreeDisplayService';
import viewModelObjectSvc from 'js/viewModelObjectService';
import _ from 'lodash';

/**
 * Local Util Methods
 */

/**
 * Util to create properties info container for the Constraint column
 * This is used By Tree Header module to render header cell
 * @param {Object} column Column
 * @param {Object} variabilityData - View Model Atomic Data <variabilityProps>
 */
let _createConstraintColumnProps = ( column, variabilityData ) => {
    // Build locale Text bundle for 'Properties Information'
    let localePropInfoMap = exports.getPropInfoFromSOAResponse( variabilityData.soaResponse );

    if( !_.isUndefined( column.newConstraintColumnProps ) &&
        Object.keys( column.newConstraintColumnProps ).length !== 0 ) {
        // Use props as coming from 'createRelateAndSubmitObjects' soa response.ServiceData
        // These props have been already processed
        column.props = { ...column.newConstraintColumnProps };
    } else {
        // AW Server is sending props with localized value, e.g.: {object_type:['Localized Constraint Type']}
        // Re-arrange structure to accommodate localized Property Display Name, e.g.:
        // {object_type: {propDisplayName: 'Type', propDisplayValue: 'Localized Constraint Type', sourceType:'Cfg0DefaultRule'}}
        let columnProps = {};
        let awServerColumnProps = _.get( variabilityData, 'soaResponse.viewModelObjectMap.' + column.name + '.props' );
        if( awServerColumnProps ) {
            let relatedObj = cdm.getObject( column.name );
            Object.entries( awServerColumnProps ).forEach( ( [ internalPropKey, propValue ] ) => {
                columnProps[ internalPropKey ] = {
                    propDisplayName: localePropInfoMap[ internalPropKey ],
                    propDisplayValue: propValue[ 0 ]
                };

                // For Constraint Type, get internal Type
                // Use ClientDataModel utility to get Parent Abstract Class
                if( internalPropKey === veConstants.GRID_CONSTANTS.CONSTRAINTS_PROP_INFO_NODES.TYPE_NODE_UID && !_.isUndefined( relatedObj ) ) {
                    columnProps[ internalPropKey ].parentAbstractClass = relatedObj.modelType.parentTypeName;
                }
            } );

            // If object_type property is not present in COTS.xml, we need to add the
            // prop in columnProps separately as we need it to show the object_type in column header
            if( !( veConstants.GRID_CONSTANTS.CONSTRAINTS_PROP_INFO_NODES.TYPE_NODE_UID in columnProps ) && !_.isUndefined( relatedObj ) ) {
                columnProps[ veConstants.GRID_CONSTANTS.CONSTRAINTS_PROP_INFO_NODES.TYPE_NODE_UID ] = {
                    propDisplayName: relatedObj.props.object_type.propertyDescriptor.displayName,
                    propDisplayValue: relatedObj.props.object_type.uiValues[ 0 ],
                    parentAbstractClass: relatedObj.modelType.parentTypeName,
                    isPropertyNotFromCots: true // This property is not present in COTS file
                };
            }
        }
        column.props = columnProps;
    }
};

/**
 * Set height of top/bottom table when Work with features is toggled on
 * When top/bottom is expanded, set height of both the tables to acquire 50% of the available space
 * @param {Boolean} isTopGrid - true if topGrid is expanded else false
 * @param {Boolean} tableInformation - table information
 */
const _setTableHeight = ( isTopGrid, tableInformation ) => {
    let topTreeTableRowElement = document.getElementsByClassName( 'aw-cfg-topTreeHeight' );
    let bottomTreeTableRowElement = document.getElementsByClassName( 'aw-cfg-bottomTreeHeight' );
    var configContext = appCtxService.getCtx( veConstants.CONFIG_CONTEXT_KEY );
    if( configContext.getUseAllVariabilityInGridEditor ) {
        if( isTopGrid === true ) {
            // Expanding top grid
            // Bottom table is assigned 50% if it's expanded, 10% otherwise
            if( tableInformation.topTableExpanded ) {
                bottomTreeTableRowElement[ 0 ].style.height = tableInformation.bottomTableExpanded ? '50%' : '10%';
            }
            // Collapsing top grid
            else {
                bottomTreeTableRowElement[ 0 ].style.height = '90%';
            }
        } else {
            // Expanding bottom grid
            // Bottom table is assigned 50% if top is expanded, 90% otherwise
            if( tableInformation.bottomTableExpanded ) {
                topTreeTableRowElement[ 0 ].style.maxHeight = '50%';
                bottomTreeTableRowElement[ 0 ].style.height = tableInformation.topTableExpanded ? '50%' : '90%';
            }
            // Collapsing top grid
            else {
                topTreeTableRowElement[ 0 ].style.maxHeight = '100%';
                bottomTreeTableRowElement[ 0 ].style.height = '10%';
            }
        }
    }
};

/**
 * Update table expansion/collapse information
 * @param {Object} tableInformation - View Model Atomic Data <variabilityProps>
 * @param {Boolean} isTopGrid - true if topGrid is expanded/collapsed else false
 * @param {Boolean} isExpanded true if the table is expanded
 */
let _updateTableExpansionCollapse = ( tableInformation, isTopGrid, isExpanded ) => {
    if( isTopGrid ) {
        tableInformation.topTableExpanded = isExpanded;
    } else {
        tableInformation.bottomTableExpanded = isExpanded;
    }
};

/**
 * Return the assigned cell Renderer for the column
 * @param {Boolean} isSnOMatrixGridEditor true if authoring Matrix Rules
 * @param {Boolean} isSubjectSectionForMatrixRule true if authoring Matrix Rules and column belongs to Subject section
 * @param {Object} vmGridData - View Model Atomic Data <top/bottom grid data>
 * @param {Function} cellClickCallback handleCell click callback
 * @param {UwDataProvider} gridDataProvider - DataProvider
 * @param {Object} vmGridSelectionState - View Model Atomic Data <gridSelectionState>
 * @param {Object} vmVariabilityProps - View Model Atomic Data <variabilityProps>
 * @returns {Object} Cell renderer
 */
let _getColumnCellRenderer = ( isSnOMatrixGridEditor, isSubjectSectionForMatrixRule, vmGridData, cellClickCallback, gridDataProvider, vmGridSelectionState, vmVariabilityProps ) => {
    if( isSubjectSectionForMatrixRule ) {
        // Add 'LOV' cell renderer for Matrix Grid - Subject section
        return pca0RendererService.lovMatrixCellRenderer( vmVariabilityProps, vmGridData );
    }
    // Add generic 'icon' cell renderer
    return pca0RendererService.iconCellRenderer(
        cellClickCallback, // cell Click handler
        veConstants.CONFIG_CONTEXT_KEY, // contextKey
        gridDataProvider, // treeDataProvider
        vmGridSelectionState, // grid Selection State
        isSnOMatrixGridEditor // isSnOMatrixGridEditor
    );
};

/**
 * Set Cell Renderers for the input column
 * @param {Object} columnDef input Column Definition
 * @param {Object} columnProps collection of properties with cellRenderers to be copied to new column
 * @param {Object} columnCellRenderer column Cell Renderer to be copied to input column Definition
 */
let _setColumnCellRenderer = ( columnDef, columnProps, columnCellRenderer ) => {
    if( !_.isUndefined( columnProps.cellRenderers ) ) {
        columnDef.cellRenderers = [ ...columnProps.cellRenderers ];
    }
    columnDef.cellRenderers.push( columnCellRenderer );
};

/**
 *   Export APIs section starts
 */
let exports = {};

/**
 * Return filter string for Constraint Grid SOA call
 * If the constraintsGridSetting is false then return 'pca0_show_current'
 * If the constraintsGridSetting is true then based on the active display mode return the filter accordingly
 * @param {Object} displayMode - Constraints Grid Editor active Display Mode
 * @returns {String} filter string
 */
export let getGridOptionFiltersForConstraintGrid = ( displayMode ) => {
    var configContext = appCtxService.getCtx( veConstants.CONFIG_CONTEXT_KEY );
    if( configContext.getUseAllVariabilityInGridEditor && displayMode.activeDisplayMode === pca0Constants.GRID_DISPLAY_MODE.FEATURES ) {
        return 'pca0_show_all';
    }
    return 'pca0_show_current';
};

/**
 * Function to populate selected object for Constraints Grid Editor.
 * @return {Array} Selected objects in Primary work Area.
 * If Cfg0ProductItem or Cfg0Dictionary is selected, then it returns empty array.
 */
export let getSelectedObjectsForConstraintsGrid = () => {
    let selectedObjectsInPWA = pca0CommonUtils.getSelectedObjectsForSOA( veConstants.CONSTRAINTS_CONTEXT_KEY );
    let configuratorContextFound = false;
    // There is no possibility that we will get more than 1 selected objects where one of the object is Cfg0ProductItem or Cfg0Dictionary.
    if( selectedObjectsInPWA.length === 1 && ( selectedObjectsInPWA[ 0 ].type === pca0Constants.CFG_OBJECT_TYPES.TYPE_PRODUCT_ITEM ||
            selectedObjectsInPWA[ 0 ].type === pca0Constants.CFG_OBJECT_TYPES.TYPE_DICTIONARY ) ) {
        configuratorContextFound = true;
    }
    return configuratorContextFound === true ? [] : selectedObjectsInPWA;
};

/**
 * Handle Display Mode change
 * @param {Object} currentDisplayMode - Constraints Grid Editor currentDisplayMode Display Mode set
 * @param {String} selectedDisplayMode - selected display mode from Toolbar (Show Current Expressions/Show All Features)
 */
export let handleDisplayModeChange = ( currentDisplayMode, selectedDisplayMode ) => {
    if( currentDisplayMode.wasAnyConstraintsSelected ) {
        currentDisplayMode.activeDisplayMode = selectedDisplayMode;
    } else {
        // Nothing is Selected, enforce show features
        // TODO Remove this else statement if command is disabled when no constraints are selected in PWA
        currentDisplayMode.activeDisplayMode = pca0Constants.GRID_DISPLAY_MODE.FEATURES;
    }
};

/**
 * Populate data provider with subsets processed out of the soaResponse
 * Build column props adding uiValue as from server
 * @param {Object} treeLoadInput - nodeBeingExpanded for the Tree Table
 * @param {UwDataProvider} gridDataProvider - DataProvider to be initialized/loaded
 * @param {Object} vmVariabilityProps - View Model Atomic Data <variabilityProps>
 * @param {Object} gridProps - Properties for respective grid
 * @param {Object} columnProvider - Column provider for grid
 * @param {Boolean} isTopGrid - true if data coming from topGrid else undefined
 * @param {String} gridEditorMode active grid Editor mode (MatrixRule vs all other Constraint Rule types)
 * @returns {Object} TreeLoadResult for the Tree Table
 */
export let loadGridDataProvider = ( treeLoadInput, gridDataProvider, vmVariabilityProps, gridProps, columnProvider, isTopGrid, gridEditorMode ) => {
    // Do not proceed until dataProvider columns are initialized
    if( !treeLoadInput || gridDataProvider.cols.length === 0 ) {
        return {};
    }
    // VariabilityProps and gridProps come as:
    // - props (value/update) from topGrid
    // - atomicData (get/set AtomicData) from bottomGrid
    let variability = vmVariabilityProps.value ? { ...vmVariabilityProps.getValue() } : { ...vmVariabilityProps.getAtomicData() };
    let gridData = gridProps.value ? { ...gridProps.getValue() } : { ...gridProps.getAtomicData() };
    if( isTopGrid ) {
        // Check for active filters and update atomic data
        let columnFilters = columnProvider.columnFilters;
        if( columnFilters && columnFilters.length > 0 ) {
            //only top grid can set filter to all child grids
            var columnFilter = _.filter( columnFilters, function( filter ) {
                return filter.columnName === pca0Constants.GRID_CONSTANTS.VARIABILITY_CONTENT;
            } );
            if( columnFilter.length > 0 ) {
                variability.activeFilter = columnFilter[ 0 ];
            }
        } else {
            delete variability.activeFilter;
        }
        vmVariabilityProps.update( variability );
    }
    let subsetUIDs = gridData.gridNodes;
    return exports.getGridTreeResult(
        treeLoadInput, // nodeBeingExpanded
        variability, // variabilityProps
        gridDataProvider, // treeDataProvider
        subsetUIDs, // subsetUIDs
        gridData, // gridData
        gridEditorMode // gridEditorMode
    );
};

/**
 * Load Constraints columns
 * @param {Object} vmVariabilityProps - View Model Atomic Data <variabilityProps>
 * @param {Object} vmGridData - View Model Atomic Data <top/bottom grid data>
 * @param {UwDataProvider} gridDataProvider - DataProvider
 * @param {Object} vmGridSelectionState - View Model Atomic Data <gridSelectionState>
 * @param {String} gridEditorMode active grid Editor mode (MatrixRule vs all other Constraint Rule types)
 * @returns {Object} Tree Column Configuration for the Tree Table
 */
export let loadConstraintsColumns = ( vmVariabilityProps, vmGridData, gridDataProvider, vmGridSelectionState, gridEditorMode ) => {
    // VariabilityProps comes as:
    // - props (value/update) from topGrid
    // - atomicData (get/set AtomicData) from bottomGrid
    let variabilityProps = vmVariabilityProps.value ? { ...vmVariabilityProps.getValue() } : { ...vmVariabilityProps.getAtomicData() };
    let isTopGrid = gridDataProvider.name === veConstants.GRID_CONSTANTS.TOP_GRID_CONSTRAINTS_DP;

    // Variability Columns
    let variabilityColumnProps = {
        displayTreeNavigationText: isTopGrid,
        enableColumnMenu: isTopGrid,
        variabilityPropertiesToDisplay: variabilityProps.soaResponse.variabilityPropertiesToDisplay
    };

    const loadColumnsResult = pca0VariabilityTreeDisplayService.loadColumns(
        variabilityProps.columnProperties, // columnProperties
        variabilityColumnProps, // variabilityColumnProps
        veConstants.CONFIG_CONTEXT_KEY, // contextKey
        gridDataProvider, // treeDataProvider
        vmGridSelectionState, // gridSelectionState
        true // skipCellRenderer
    );

    let isSnOMatrixGridEditor = gridEditorMode === veConstants.CFG_OBJECT_TYPES.ABS_MATRIX_RULE;
    let isSubjectSectionForMatrixRule = isSnOMatrixGridEditor && !isTopGrid;

    // Set cell Renderers
    let cellRenderer = _getColumnCellRenderer(
        isSnOMatrixGridEditor, isSubjectSectionForMatrixRule, vmGridData, pca0GridAuthoringService.handleCellClick, gridDataProvider, vmGridSelectionState, vmVariabilityProps );
    loadColumnsResult.columnInfos.forEach( ( column ) => {
        if( column.name !== pca0Constants.GRID_CONSTANTS.VARIABILITY_CONTENT ) {
            // Set Cell Renderers as per variabilityProps.columnProperties
            let columnProps = _.find( variabilityProps.columnProperties, { propertyUid: column.uid } );
            _setColumnCellRenderer( column, columnProps, cellRenderer );

            // Generate Column 'props'
            column.props = {};

            if( !column.isSplitColumn ) {
                _createConstraintColumnProps( column, variabilityProps );
            }

            // Declare LOV component to display Lov Entries in dropdown
            // For Matrix Rule only in (Subject) Bottom grid
            if( isSubjectSectionForMatrixRule ) {
                column.renderingHint = 'PcaFeatureDispositionLovEdit';
            }
        }
    } );

    return {
        columns: loadColumnsResult.columnInfos
    };
};

/**
 * Updates the column configuration based on additional property columns loaded from Cots file
 * This method is called after table columns+vmos rendering so we have access to updatedVMOs
 * This is time-critical especially when we are reloading Grids after selection changes in PWA
 * @param {Object} response - SOA response for getTableViewModelProperties
 * @param {UwDataProvider} treeDataProvider - Tree Data Provider
 * @param {Object} vmGridSelectionState - View Model Atomic Data <gridSelectionState>
 * @returns {Object} - Returns the updated column configuration
 */
export let updateColumnConfig = ( response, treeDataProvider, vmGridSelectionState ) => {
    /**
     * TODO
     * Here, we are only updating visible VMOs
     * SOA call was made with input containing ALL nodes, including the ones not rendered (no VMOs for this)
     * So when expanding a node, we don't have additional properties cached anywhere
     * Solution: create a separate map or update current viewModelObjectMap so this information is cached
     */
    let currColumnConfig = treeDataProvider.columnConfig;
    let newCurrColumnConfigCols = [ ...currColumnConfig.columns ];
    let newColumnConfig = response.output.columnConfig;
    let propertyColumnUids = [];
    newColumnConfig.columns.forEach( ( newColumnProps, newColumnIdx ) => {
        // If column already is rendered, skip to avoid duplicates
        let isColumnNotDefined = _.isUndefined( _.find( currColumnConfig.columns, colDef => colDef.propertyName === newColumnProps.propertyName ) );
        if( isColumnNotDefined && !newColumnProps.hiddenFlag ) {
            // Build new column definition
            newColumnProps.gridID = pca0CommonConstants.GRID_CONSTANTS.CONSTRAINTS_GRID;
            newColumnProps.isPropertyColumn = true;
            newColumnProps.propertyDisplayName = newColumnProps.displayName;
            newColumnProps.columnWidth = veConstants.GRID_CONSTANTS.DEFAULT_SETTINGS.COLUMN_WIDTH;

            let newColumnDef = pca0VariabilityTreeDisplayService.createColumnDef( newColumnProps, veConstants.CONFIG_CONTEXT_KEY, treeDataProvider, vmGridSelectionState );
            propertyColumnUids.push( newColumnProps.propertyName );

            // +1: always leave 'Variability Content' [TreeNavigation] as 1st column
            newCurrColumnConfigCols.splice( newColumnIdx + 1, 0, newColumnDef );
        }
    } );

    // Analyze returned modelObjects and update propertyMap for loaded VMOs
    const modelObjs = response.ServiceData.modelObjects;
    let vmos = treeDataProvider.getViewModelCollection().getLoadedViewModelObjects();
    let updatedVmos = [ ...vmos ];
    updatedVmos.forEach( vmo => {
        // modelObject may be undefined: soaInput only contained families/features
        const modelObject = modelObjs[ vmo.nodeUid ];
        if( !_.isUndefined( modelObject ) ) {
            propertyColumnUids.forEach( newColumnUid => {
                vmo.props[ newColumnUid ] = {
                    // Note: modelObject may not contain values for the VMO
                    // e.g. VMO is a feature and property is supported in families only (i.e. isMultiSelect)
                    uiValue: _.get( modelObject, 'props[' + newColumnUid + ']' ) ? modelObject.props[ newColumnUid ].dbValues[ 0 ] : '',
                    dbValue: [ 5 ]
                };
            } );
        }
    } );

    return {
        columns: newCurrColumnConfigCols,
        typesForArrange: _.union( currColumnConfig.typesForArrange, newColumnConfig.typesForArrange )
    };
};

/**
 * Generate the Tree Load Result:
 * i.e. the stricture needed to feed the DataProvider in the splm-table in tree mode
 * @param {ViewModelTreeNode} nodeBeingExpanded - Parent node that is expanded initial parent node is always "variabilityTreeData"
 * @param {Object} variabilityProps - Atomic props which holds extra details required to render tree like filtering text
 * @param {UwDataProvider} treeDataProvider - Tree Data Provider
 * @param {Array} subsetUIDs - UIDs for the subset rootNodes to be displayed
 * @param {Object} gridData - Grid specific details: this function can be used as generic so consumer grid should pass required details to it.
 * @param {String} gridEditorMode active grid Editor mode (MatrixRule vs all other Constraint Rule types)
 * @returns {Object} - The Tree Load Result
 */
export let getGridTreeResult = ( nodeBeingExpanded, variabilityProps, treeDataProvider, subsetUIDs, gridData, gridEditorMode ) => {
    let parentNode = nodeBeingExpanded;
    /**
     * <TODO>
     * variabilityProps is intended to store basic details, not whole response
     * Need to remove soaResponse from variabilityProps
     */
    let soaResponse = variabilityProps.soaResponse;
    let treeNodes = [];
    let variabilityNodes = gridData.variabilityNodes;
    let inputNode = _.find( variabilityNodes, { nodeUid: parentNode.nodeUid } );

    let parentGridNode = _.find( variabilityNodes, ( variabilityNode ) => {
        return variabilityNode.nodeUid === nodeBeingExpanded.uid &&
            _.every( variabilityNode.props.parentTree, ( parent ) => subsetUIDs.includes( parent ) );
    } );

    if( inputNode ) {
        // There may be more than 1 input nodes present in SoaResponse's variabilityTreeData.
        // For ex. Fuel family may be present in Subject as well as condition. The differentiation between these 2 nodes
        // is done via props ( parentTree property ).
        // The below logic is written to select the correct input node based on subsetUID
        // (ex. select Fuel family node of Condition table from SoaResponse variabilityTreeData if subsetUID is condition table).

        // Below array contains the children Node already present in NodeBeingExpanded. Make sure we don't
        // add those elements in childrenUids of inputNode otherwise it may cause duplication of nodes.
        let childrenNodesInNodeBeingExpanded = [];
        if( nodeBeingExpanded.children ) {
            childrenNodesInNodeBeingExpanded = _.map( nodeBeingExpanded.children, ( child ) => {
                return child.nodeUid;
            } );
        }

        // Find variabilityNode in subset of variability nodes for the grid
        inputNode = _.cloneDeep( _.find( variabilityNodes, { nodeUid: parentNode.nodeUid } ) );

        // parentGridNode will be defined only if family is newly added in table using Pick And choose.
        if( parentGridNode ) {
            inputNode.childrenUids = _.union( inputNode.childrenUids, parentGridNode.childrenUids && _.filter( parentGridNode.childrenUids, ( child ) => {
                return !childrenNodesInNodeBeingExpanded.includes( child );
            } ) );
        } else {
            // This is the case where family is not newly added but features are newly added in table using pick and choose.
            let childrenUids = _.reduce( variabilityNodes, ( childUids, variabilityNode ) => {
                if( variabilityNode.parent && _.isEqual( nodeBeingExpanded.uid, variabilityNode.parent[ 0 ] ) &&
                    !childrenNodesInNodeBeingExpanded.includes( variabilityNode.nodeUid ) ) {
                    childUids.push( variabilityNode.nodeUid );
                }
                return childUids;
            }, [] );

            inputNode.childrenUids = _.union( inputNode.childrenUids, childrenUids );
        }

        // filter childrenUids in such a way that there is no duplication of nodes in nodeBeingExpanded and inputNodes's childrenUids.
        inputNode.childrenUids = _.filter( inputNode.childrenUids, ( childUid ) => {
            return !childrenNodesInNodeBeingExpanded.includes( childUid );
        } );
    } else {
        // For the generic input node, look in the entire variability data
        // This contains al nodes, including 'Properties information' that do not belong to specific grids
        inputNode = _.find( pca0CommonUtils.getVariabilityNodes( soaResponse ), { nodeUid: parentNode.nodeUid } );
    }

    // Tree Structure reload
    // recursive tree load operation starting from Root Node
    if( nodeBeingExpanded.id === pca0Constants.GRID_CONSTANTS.TREE_CONTAINER_KEY ) { // First level
        // [LCS-1020457] NOTE of misalignment:
        // If user quickly selects items one by one in PWA,
        // Our logic might not have the time to fully initiate a SOA call and process its response.
        // This is a risk of crash when initializing gridData
        // More specifically variabilityNodes (rootNode is not initialized)
        // Fix: return empty gridResult when this happens
        // NOTE: eventually the final SOA response is processed without further overlapping
        // and data is displayed correctly
        if( variabilityNodes.length === 0 ) {
            return {
                parentNode: nodeBeingExpanded,
                childNodes: [],
                totalChildCount: 0,
                startChildNdx: 0
            };
        }

        let rootElement = variabilityNodes.filter( treeNode => treeNode.nodeUid === '' );
        assert( rootElement, 'RootElement is missing in the response' );
        parentNode = rootElement[ 0 ];
        // This is the main entry point: dataProvider objects initialization
        // Tree is being loaded for the first time, OR
        // any user action triggered data reload (e.g. change of display mode)
        let rootNode = { ...parentNode };
        // Filter SOA response: remove from rootNode.childrenUids all non matching UIDs
        rootNode.childrenUids = rootNode.childrenUids.filter( id => subsetUIDs.includes( id ) );

        if( gridData.expandAll ) {
            pca0VariabilityTreeDisplayService.recursiveCreateTreeNode(
                veConstants.CONFIG_CONTEXT_KEY, // contextKey
                rootNode, // rootNode
                nodeBeingExpanded.levelNdx + 1, // expandingLevel
                treeNodes, // treeNodes
                [], // nodeBeingExpandedChildren
                soaResponse, // soaResponse
                gridData.businessObjectToSelectionMap, // selectionMap
                gridData.backupOfBusinessObjectToSelectionMap, // backupSelectionMap
                subsetUIDs, // for Constraints GridEditor, use special background for root nodes of subsets
                undefined,
                undefined,
                gridData, // for constraint grids
                !_.isUndefined( treeDataProvider.columnConfig ) ? treeDataProvider.columnConfig.columns : [], // for constraint grids
                undefined, // gridEditorSelections
                variabilityProps.splitColumnsMap, // map for splitColumns,
                variabilityProps.activeFilter,
                treeDataProvider.name === veConstants.GRID_CONSTANTS.BOTTOM_GRID_CONSTRAINTS_DP // isBottomGrid
            );
        } else {
            // When collapsing all, look for expand option for each dataProvider
            pca0VariabilityTreeDisplayService.recursiveCreateTreeNode(
                veConstants.CONFIG_CONTEXT_KEY, // contextKey
                rootNode, // rootNode
                nodeBeingExpanded.levelNdx + 1, // expandingLevel
                treeNodes, // treeNodes
                [], // nodeBeingExpandedChildren
                soaResponse, // soaResponse
                gridData.businessObjectToSelectionMap, // selectionMap
                gridData.backupOfBusinessObjectToSelectionMap, // backupSelectionMap
                subsetUIDs, // for Constraints GridEditor, use special background for root nodes of subsets
                gridData.expandOptions.collapseAllLevel, // stopExpansion level
                gridData.expandOptions.summaryLevel, // for Constraints GridEditor, show Family Summary (level 1) when structure is not expanded
                gridData, // for constraint grids
                !_.isUndefined( treeDataProvider.columnConfig ) ? treeDataProvider.columnConfig.columns : [], // for constraint grids
                undefined, // gridEditorSelections
                variabilityProps.splitColumnsMap, // map for splitColumns
                variabilityProps.activeFilter,
                treeDataProvider.name === veConstants.GRID_CONSTANTS.BOTTOM_GRID_CONSTRAINTS_DP // isBottomGrid
            );
        }
    } else if( inputNode ) {
        // Manual expansion of a tree node
        // Note: when expanding a node, ignore any active filters:
        // If node is present, this means node is filtered -> children are filtered by default
        var childIDs = inputNode.childrenUids;

        // If there are no child elements, update isLeaf property based on SOA response
        if( !childIDs && inputNode.hasOwnProperty( 'props' ) && inputNode.props.hasOwnProperty( 'isLeaf' ) ) {
            pca0CommonUtils.setIsLeafProperty( inputNode, nodeBeingExpanded );
        }

        childIDs.forEach( id => {
            var childNdx = childIDs.indexOf( id );

            // Validate if cell summary is needed
            let expandingLevel = nodeBeingExpanded.levelNdx + 1;
            let treeNode = pca0VariabilityTreeDisplayService.createViewModelTreeNode(
                veConstants.CONFIG_CONTEXT_KEY, // contextKey
                id, // nodeUid
                expandingLevel, // levelNdx
                nodeBeingExpanded.nodeUid, // parentNodeUid,
                nodeBeingExpanded.alternateID, // parentNode alternateID,
                childNdx, // childNdx
                soaResponse, // soaResponse
                gridData.businessObjectToSelectionMap, // selectionMap
                gridData.backupOfBusinessObjectToSelectionMap, // selectionMap
                !_.isUndefined( subsetUIDs ) && subsetUIDs.includes( id ), // isSpecialBackgroundCell
                gridData, // grid data
                treeDataProvider.columnConfig.columns, // columnConfig
                variabilityProps.splitColumnsMap // map for splitColumns
            );

            // Update Summary if needed
            if( expandingLevel === gridData.expandOptions.summaryLevel ) {
                pca0CommonUtils.updateViewModelTreeNodeSummary(
                    gridData.businessObjectToSelectionMap, // selectionMap
                    treeNode, // viewModelTreeNode
                    gridData.viewModelObjectMap,
                    treeDataProvider.columnConfig.columns,
                    treeDataProvider.name === veConstants.GRID_CONSTANTS.BOTTOM_GRID_CONSTRAINTS_DP // isBottomGrid
                );
            }
            treeNodes.push( treeNode );
        } );
    }

    // Adjust TreeNodes Props for Subject section when authoring Matrix Rules
    let isSnOMatrixGridEditor = gridEditorMode === veConstants.CFG_OBJECT_TYPES.ABS_MATRIX_RULE;
    let isSubjectGrid = gridData.gridNodes.includes( veConstants.GRID_CONSTANTS.CONSTRAINTS_SUBJECT_NODE_UID );
    if( isSubjectGrid && isSnOMatrixGridEditor && !_.isUndefined( treeDataProvider.columnConfig ) ) {
        treeDataProvider.columnConfig.columns.forEach( columnDef => {
            if( columnDef.name !== pca0Constants.GRID_CONSTANTS.VARIABILITY_CONTENT ) {
                treeNodes.forEach( treeNode => {
                    exports.setSubjectVmoPropsInSnOMatrixGridEditor( treeNode, columnDef );
                } );
            }
        } );
    }

    return {
        parentNode: nodeBeingExpanded,
        childNodes: treeNodes,
        totalChildCount: treeNodes.length,
        startChildNdx: 0
    };
};

/**
 * Util to get 'Properties Information' to display Data in labels/tooltips, etc.
 * e.g. {cfg0Message: 'Message'}
 * This is to avoid carrying entire variabilityTreeData for i18n purposes
 * [Property Names come localized from the server]
 * @param {Object} variabilitySoaResponse soaResponse containing variability information
 * @returns {Object} localized Prop Info Map
 */
export let getPropInfoFromSOAResponse = ( variabilitySoaResponse ) => {
    let localePropInfoMap = {};
    let propInfoNode = _.find( variabilitySoaResponse.variabilityTreeData, { nodeUid: veConstants.GRID_CONSTANTS.CONSTRAINTS_PROP_INFO_NODE_UID } );
    if( !_.isUndefined( propInfoNode ) ) {
        let vmoMap = variabilitySoaResponse.viewModelObjectMap;
        _.forEach( propInfoNode.childrenUids, propKey => {
            localePropInfoMap[ propKey ] = vmoMap[ propKey ].displayName;
        } );
    }
    return localePropInfoMap;
};

/**
 * Reflect applied column width changes in Top grid into Bottom grid
 * @param {UwDataProvider} gridDataProvider Bottom Table Data provider
 * @param {Object} eventData the eventData info container
 * @returns {Object} - New ColumnConfig to be dispatched
 */
export let handleColumnArrange = ( gridDataProvider, eventData ) => {
    let newColumnInfos = [ ...gridDataProvider.columnConfig.columns ];
    _.forEach( newColumnInfos, columnInfo => {
        columnInfo.width = _.find( eventData.columns, { name: columnInfo.name } ).drawnWidth;
    } );

    return {
        columnConfig: {
            columns: [ ...newColumnInfos ]
        }
    };
};

/**
 * Add split column information to variability map:
 * - Update map of split column IDs
 * - Create new column definition in atomic data [columnProperties]
 * - Add new entry in selection map for top/bottom grids
 * @param {Object} eventData - data carried by validate trigger event
 * @param {Object} vmGridSettingsData - View Model Atomic Data <gridSettings>
 * @param {Object} vmTopGridData - View Model Atomic Data <topGrid>
 * @param {Object} vmBottomGridData - View Model Atomic Data <bottomGrid>
 * @param {Object} vmVariabilityProps - View Model Atomic Data <variabilityProps>
 */
export let createSplitColumn = function( eventData, vmGridSettingsData, vmTopGridData, vmBottomGridData, vmVariabilityProps ) {
    // Clone current status for VM data and fields (atomic data)
    let gridSettingsData = { ...vmGridSettingsData.getAtomicData() };
    let topGridData = { ...vmTopGridData.getAtomicData() };
    let bottomGridData = { ...vmBottomGridData.getAtomicData() };
    var variabilityProps = { ...vmVariabilityProps.getAtomicData() };

    let splitColumnProps = eventData.columnDef;
    splitColumnProps.enableColumnMenu = true;
    splitColumnProps.gridID = pca0CommonConstants.GRID_CONSTANTS.CONSTRAINTS_GRID;

    // Set width based on Settings
    splitColumnProps.columnWidth = gridSettingsData.useCompactColumnWidth ?
        pca0CommonConstants.GRID_CONSTANTS.COMPACT_COLUMN_WIDTH :
        gridSettingsData.columnWidth;

    let originalColumnName = splitColumnProps.originalColumnName;
    let splitColumnUID = splitColumnProps.propertyUid;

    // Update Map of Split Columns
    if( !variabilityProps.splitColumnsMap[ originalColumnName ] ) {
        variabilityProps.splitColumnsMap[ originalColumnName ] = [];
    }
    variabilityProps.splitColumnsMap[ originalColumnName ].push( {
        uid: splitColumnUID,
        isSplitSubject: splitColumnProps.isSplitSubject
    } );

    // Update list of new constraints
    // This is needed when creating propertyMap on each VMO
    variabilityProps.newConstraints.push( { isSplitColumn: true, propertyUid: splitColumnUID, originalColumnName: originalColumnName, isSplitSubject: splitColumnProps.isSplitSubject } );

    // Update columnProperties on variabilityProps
    // 1 - update Original Column Definition to mark a split action is active
    // 2 - add new SplitColumn Def to the array
    let columnProperties = [ ...variabilityProps.columnProperties ];
    let originalColumnDef = _.find( variabilityProps.columnProperties, { propertyUid: originalColumnName } );
    originalColumnDef.hasSplitSubject = splitColumnProps.isSplitSubject;

    // NOTE: we use '-1' as index was calculated as columnDef.index is based on an array including variabilityContent column
    columnProperties.splice( eventData.newColumnIndexToInsert - variabilityProps.soaResponse.variabilityPropertiesToDisplay.length - 1, 0, splitColumnProps );
    variabilityProps.columnProperties = columnProperties;

    // Update selection maps:
    // - add entry to selectionMap of top/bottom grids
    // // - copy over non-editable selections
    //   so they won't be sent to server on Save
    topGridData.businessObjectToSelectionMap[ splitColumnUID ] = {};
    bottomGridData.businessObjectToSelectionMap[ splitColumnUID ] = {};
    let sourceSelectionMap;
    if( /*Copy over Condition expressions in bottom grid if split subject and subject is in top grid*/
        splitColumnProps.isSplitSubject && gridSettingsData.showSubjectInTopGrid ||
        /*Copy over Subject expressions in bottom grid if split condition and subject is in bottom grid*/
        !splitColumnProps.isSplitSubject && !gridSettingsData.showSubjectInTopGrid
    ) {
        sourceSelectionMap = _.cloneDeep( bottomGridData.businessObjectToSelectionMap[ originalColumnName ] ); // {...} is not enough
        bottomGridData.businessObjectToSelectionMap[ splitColumnUID ] = sourceSelectionMap;
        bottomGridData.backupOfBusinessObjectToSelectionMap[ splitColumnUID ] = { ...sourceSelectionMap };
    } else {
        // Copy over Condition expressions in top grid if split subject and subject is in bottom grid OR
        // Copy over Subject expressions in top grid if split condition and subject is in top grid
        sourceSelectionMap = _.cloneDeep( topGridData.businessObjectToSelectionMap[ originalColumnName ] ); // {...} is not enough
        topGridData.businessObjectToSelectionMap[ splitColumnUID ] = sourceSelectionMap;
        topGridData.backupOfBusinessObjectToSelectionMap[ splitColumnUID ] = { ...sourceSelectionMap };
    }

    // Update AtomicData
    vmVariabilityProps.setAtomicData( variabilityProps );
    vmTopGridData.setAtomicData( topGridData );
    vmBottomGridData.setAtomicData( bottomGridData );
};

/**
 * Update ViewModel Collection for the Data Provider
 * Add new Split Column in the props list of each ViewModel Object node
 * Copy selections from original column when needed
 * Update Column Config
 * @param {String} splitColumnUID unique identifier of new Split Column
 * @param {UwDataProvider} treeDataProvider - Tree Data Provider
 * @param {Object} vmGridData View Model Atomic Data <topGrid>/<bottomGrid>
 * @param {Object} vmVariabilityProps - View Model Atomic Data <variabilityProps>
 * @param {Object} vmGridSelectionState - View Model Atomic Data <gridSelectionState>
 * @param {String} gridEditorMode active grid Editor mode (MatrixRule vs all other Constraint Rule types)
 * @returns {Object} columnConfig - column config of tree data provider
 */
export let addSplitColumnToGrid = function( splitColumnUID, treeDataProvider, vmGridData, vmVariabilityProps, vmGridSelectionState ) {
    let gridData = vmGridData.getAtomicData ? vmGridData.getAtomicData() : vmGridData.getValue();
    let variabilityProps = vmVariabilityProps.getAtomicData ? vmVariabilityProps.getAtomicData() : vmVariabilityProps.getValue();
    let splitColumnIndex = _.findIndex( variabilityProps.columnProperties, { propertyUid: splitColumnUID } );
    let splitColumnProps = variabilityProps.columnProperties[ splitColumnIndex ];
    let originalColumnName = splitColumnProps.originalColumnName;
    let isSubjectGrid = gridData.gridNodes.includes( veConstants.GRID_CONSTANTS.CONSTRAINTS_SUBJECT_NODE_UID );

    // Special flag for read-only copied selections from original column
    let isSectionReadOnly = splitColumnProps.isSplitSubject && !isSubjectGrid ||
        !splitColumnProps.isSplitSubject && isSubjectGrid;

    // Add new Split column to ViewModelCollection and update column Config
    let vmos = treeDataProvider.getViewModelCollection().getLoadedViewModelObjects();
    _.forEach( vmos, vmo => {
        vmo.props[ splitColumnUID ] = pca0CommonUtils.getViewModelProperty(
            splitColumnUID, // name
            vmo.parentUID, // parentUid
            isSectionReadOnly ? vmo.props[ originalColumnName ].dbValue[ 0 ] : 0, // propertyValue
            { isSplitCellEditDisabled: isSectionReadOnly } // props
        );
    } );

    // Create new column definition for new constraint
    let splitColumnDef = pca0VariabilityTreeDisplayService.createColumnDef( splitColumnProps, veConstants.CONFIG_CONTEXT_KEY, treeDataProvider, vmGridSelectionState );
    let newColumnInfos = [ ...treeDataProvider.columnConfig.columns ];
    newColumnInfos.splice( splitColumnIndex + variabilityProps.soaResponse.variabilityPropertiesToDisplay.length + 1, 0,
        splitColumnDef ); // '+1' is needed as columnConfig includes variabilityContent column

    // Update property on original column
    let originalColumnDef = _.find( newColumnInfos, { uid: originalColumnName } );
    let originalColumnProps = _.find( variabilityProps.columnProperties, { propertyUid: originalColumnName } );
    originalColumnDef.hasSplitSubject = originalColumnProps.hasSplitSubject;

    return {
        treeColumnConfig: {
            columns: newColumnInfos
        }
    };
};

/**
 * Update ViewModel Collection for the Data Provider and update Column Config
 * Add new Constraint in the props list of each ViewModel Object node
 * @param {String} constraintUID UID of created constraint
 * @param {UwDataProvider} treeDataProvider DataProvider to be initialized/loaded
 * @param {Object} vmVariabilityProps - View Model Atomic Data <variabilityProps>
 * @param {Object} vmGridData - View Model Atomic Data <top/bottom grid data>
 * @param {Object} vmGridSelectionState - View Model Atomic Data <gridSelectionState>
 * @param {String} gridEditorMode active grid Editor mode (MatrixRule vs all other Constraint Rule types)
 * @returns {Object} columnConfig - column config of tree data provider
 */
export let addNewConstraintToGrid = function( constraintUID, treeDataProvider, vmVariabilityProps, vmGridData, vmGridSelectionState, gridEditorMode ) {
    // Create new column definition for new constraint
    let variabilityProps = vmVariabilityProps.getAtomicData ? vmVariabilityProps.getAtomicData() : vmVariabilityProps.getValue();
    let newColumnProps = variabilityProps.columnProperties[ 0 ]; // new constraint is added on top of the list
    let newColumnDef = pca0VariabilityTreeDisplayService.createColumnDef(
        newColumnProps,
        veConstants.CONFIG_CONTEXT_KEY,
        treeDataProvider,
        vmGridSelectionState,
        true // Skip Cell Renderer
    );

    // Set cell Renderers
    let isTopGrid = treeDataProvider.name === veConstants.GRID_CONSTANTS.TOP_GRID_CONSTRAINTS_DP;
    let isSnOMatrixGridEditor = gridEditorMode === veConstants.CFG_OBJECT_TYPES.ABS_MATRIX_RULE;
    let isSubjectSectionForMatrixRule = isSnOMatrixGridEditor && !isTopGrid;
    let cellRenderer = _getColumnCellRenderer( isSnOMatrixGridEditor, isSubjectSectionForMatrixRule,
        vmGridData, pca0GridAuthoringService.handleCellClick, treeDataProvider, vmGridSelectionState, vmVariabilityProps );
    _setColumnCellRenderer( newColumnDef, newColumnProps, cellRenderer );

    if( !newColumnDef.isSplitColumn ) {
        _createConstraintColumnProps( newColumnDef, variabilityProps );
    }

    // Declare LOV component to display Lov Entries in dropdown
    // For Matrix Rule only in (Subject) Bottom grid
    let isBottomGrid = treeDataProvider.name === veConstants.GRID_CONSTANTS.BOTTOM_GRID_CONSTRAINTS_DP;
    if( newColumnProps.newConstraintColumnProps.object_type.parentAbstractClass === 'Cfg0AbsMatrixRule' && isBottomGrid ) {
        newColumnDef.renderingHint = 'PcaFeatureDispositionLovEdit';
    }

    // Add new column after VariabilityContent and Property Column(s), if any.
    let newColumnInfos = [ ...treeDataProvider.columnConfig.columns ];
    let propColumnIdxs = [];
    newColumnInfos.forEach( columnDef => {
        if( columnDef.isPropertyColumn ) {
            propColumnIdxs.push( _.indexOf( newColumnInfos, columnDef ) );
        }
    } );
    let lastPropertyColumnIdx = _.isEmpty( propColumnIdxs ) ? 0 : _.max( propColumnIdxs );

    newColumnInfos.splice( lastPropertyColumnIdx + 1, 0, newColumnDef );

    let propInfoUIDs = pca0CommonUtils.getPropertiesInformationUIDs( variabilityProps.soaResponse.variabilityTreeData );
    let vmos = treeDataProvider.getViewModelCollection().getLoadedViewModelObjects();
    _.forEach( vmos, vmo => {
        // Add value 0 by default for all VMOs
        let propertyValue = 0;

        // Special handling for 'Properties Information': add values based on column props
        if( pca0CommonUtils.isConstraintsEditorPropInfoNodeUid( vmo.nodeUid, propInfoUIDs ) &&
            !_.isUndefined( _.get( newColumnDef, 'newConstraintColumnProps["' + vmo.nodeUid + '"].propDisplayValue' ) ) ) {
            propertyValue = newColumnDef.newConstraintColumnProps[ vmo.nodeUid ].propDisplayValue;
        }

        vmo.props[ constraintUID ] = pca0CommonUtils.getViewModelProperty( constraintUID, vmo.nodeUid, propertyValue, {} );

        // Adjust TreeNodes Props for for Subject section
        let isSnOMatrixGridEditor = gridEditorMode === veConstants.CFG_OBJECT_TYPES.ABS_MATRIX_RULE;
        let isBottomGrid = treeDataProvider.name === veConstants.GRID_CONSTANTS.BOTTOM_GRID_CONSTRAINTS_DP;
        if( isSnOMatrixGridEditor && isBottomGrid ) {
            exports.setSubjectVmoPropsInSnOMatrixGridEditor( vmo, newColumnDef, true );
        }
    } );

    return {
        treeColumnConfig: {
            columns: newColumnInfos
        }
    };
};

/**
 * Set Display Mode
 * This Util is called when loading Variability Data (first loading and any PWA selection change)
 * ViewModel property displayMode is used to:
 * - prepare SOA input to get variability data and
 * - to tune toolbar shuttle command for displayMode setting
 *
 * We need to understand the use of property wasAnyConstraintsSelected
 * - 1st scenario ( Work with all features is toggled on & we enter into Grid Editor without any selection in PWA ):
 *   - We see entire variability in grid editor ( Reason - We come to this function when we enter into grid editor.
 *   if( configContext.getUseAllVariabilityInGridEditor ) evaluates to true & if( selectedObjects.length === 0 ) evaluates
 *   to true, and the active display mode is set to ALL FEATURES. wasAnyConstraintsSelected is set to false ( which it already was))
 * - 2nd scenario ( Work with all features is toggled on & we enter into Grid Editor with SOME selection in PWA ):
 *   - We see minimal variability in grid editor ( Reason - We come to this function when we enter into grid editor.
 *   if( configContext.getUseAllVariabilityInGridEditor ) evaluates to true & if( selectedObjects.length === 0 ) evaluates
 *   to false, if( !displayMode.wasAnyConstraintsSelected ) evaluates to true ( because default value of wasAnyConstraintsSelected is false
 *   and we have not changed it anywhere till now),
 *   and the active display mode is set to CURRENT. wasAnyConstraintsSelected is set to true now )
 * - 3rd scenario ( In the continuation of 2nd scenario ) - If I turn display mode to Show All features
 *   - We see entire variability of selected constraints ( Reason -We come to this function when we enter into grid editor.
 *   if( configContext.getUseAllVariabilityInGridEditor ) evaluates to true & if( selectedObjects.length === 0 ) evaluates
 *   to false ( because we have something selected in PWA), if( !displayMode.wasAnyConstraintsSelected ) evaluates to false ( because
 *   in scenario 2, we turned in to true, hence, we honor whatever value was already there in displayMode( ALL features )
 *   and the active display mode is set to ALL FEATURES.
 * - 4th scenario ( In continuation of 3rd scenario ) - If I select any other constraint
 *   - We see entire variability of selected constraints i.e. display mode set by user in scenario 3 is honored ( Reason:
 *    if( configContext.getUseAllVariabilityInGridEditor ) evaluates to true, if( selectedObjects.length === 0 ) evaluates to false, if( !displayMode.wasAnyConstraintsSelected )
 *   evaluates to false, hence, display mode is not set to CURRENT, and display mode of user which was set user by user scenario 3 ( Show All features ) is honored  )
 * @param {Object} displayMode ViewModel Property of active DisplayMode in GridEditor
 * @returns {Object} ViewModelProperty displayMode to be updated
 */
export let setDisplayMode = ( displayMode ) => {
    // DisplayMode is adjusted based on Preference value.
    // If preference is not set to get all variability, display mode is not modified ('current' value was set on init Actions)
    // If preference is set to get all variability, display mode change is updated.
    var configContext = appCtxService.getCtx( veConstants.CONFIG_CONTEXT_KEY );
    let newDisplayMode = { ...displayMode };
    let selectedObjects = exports.getSelectedObjectsForConstraintsGrid();
    if( configContext.getUseAllVariabilityInGridEditor ) {
        if( selectedObjects.length === 0 ) {
            newDisplayMode.activeDisplayMode = pca0Constants.GRID_DISPLAY_MODE.FEATURES;
            newDisplayMode.wasAnyConstraintsSelected = false;
        } else {
            // At least one constraint is selected
            // DisplayMode to be set depends on previous number of selected constraints:
            // - if previously *no* constraints were selected, we do *not* honor the preference value and enforce 'Current Expressions'
            // - otherwise (one or more constraints were previously selected) keep current value
            if( !displayMode.wasAnyConstraintsSelected ) {
                newDisplayMode.activeDisplayMode = pca0Constants.GRID_DISPLAY_MODE.CURRENT;
            }
            newDisplayMode.wasAnyConstraintsSelected = true;
        }
    } else if( selectedObjects.length > 0 ) {
        newDisplayMode.wasAnyConstraintsSelected = true;
    }
    return newDisplayMode;
};

/**
 * Update summary for input View Model Tree Node
 * @param {ViewModelTreeNode} viewModelTreeNode - ViewModelTreeNode toggled in the grid
 * @param {UwDataProvider} treeDataProvider - DataProvider to be initialized/loaded
 * @param {Object} gridData - grid Information container (including selection map for the grid)
 * @param {String} gridEditorMode active grid Editor mode (MatrixRule vs all other Constraint Rule types)
 */
export let updateNodeSummary = function( viewModelTreeNode, treeDataProvider, gridData, gridEditorMode ) {
    let vmos = treeDataProvider.getViewModelCollection().getLoadedViewModelObjects();
    let updatedVMOs = [ ...vmos ];
    let vmo = _.find( updatedVMOs, { nodeUid: viewModelTreeNode.nodeUid } );

    let gridProps = gridData.getValue ? gridData.getValue() : gridData.getAtomicData();
    let isBottomGrid = treeDataProvider.name === veConstants.GRID_CONSTANTS.BOTTOM_GRID_CONSTRAINTS_DP;

    // Update VMOs
    pca0CommonUtils.updateViewModelTreeNodeSummary(
        gridProps.businessObjectToSelectionMap, // selectionMap
        vmo, // viewModelTreeNode,
        gridProps.viewModelObjectMap,
        treeDataProvider.columnConfig.columns, // column Infos
        isBottomGrid
    );

    // Adjust TreeNodes Props for for Subject section
    let isSnOMatrixGridEditor = gridEditorMode === veConstants.CFG_OBJECT_TYPES.ABS_MATRIX_RULE;
    if( isSnOMatrixGridEditor && isBottomGrid ) {
        treeDataProvider.columnConfig.columns.forEach( columnDef => {
            if( columnDef.name !== pca0Constants.GRID_CONSTANTS.VARIABILITY_CONTENT ) {
                exports.setSubjectVmoPropsInSnOMatrixGridEditor( vmo, columnDef );
            }
        } );
    }

    if( !viewModelTreeNode.isExpanded ) {
        // Call dispatch on data provider
        treeDataProvider.update( updatedVMOs, updatedVMOs.length );
    }
};

/**
 * DOM manipulation to adjust top/bottom tree table height
 * @param {ViewModelTreeNode} viewModelTreeNode - ViewModelTreeNode toggled in the grid
 * @param {Object} isTopGrid - true if action performed on topGrid else false
 * @param {Object} vmVariabilityProps - View Model Atomic Data <variabilityProps>
 */
export let updateTopAndBottomTableHeight = function( viewModelTreeNode, isTopGrid, vmVariabilityProps ) {
    let variabilityProps = vmVariabilityProps.getValue ? { ...vmVariabilityProps.getValue() } : { ...vmVariabilityProps.getAtomicData() };
    const isRoot = viewModelTreeNode.id === veConstants.GRID_CONSTANTS.CONSTRAINTS_SUBJECT_NODE_UID ||
        viewModelTreeNode.id === veConstants.GRID_CONSTANTS.CONSTRAINTS_CONDITION_NODE_UID;
    if( !viewModelTreeNode.isExpanded && isRoot ) {
        _updateTableExpansionCollapse( variabilityProps.tableInformation, isTopGrid, false );
        _setTableHeight( isTopGrid, variabilityProps.tableInformation );
    } else if( isRoot ) {
        _updateTableExpansionCollapse( variabilityProps.tableInformation, isTopGrid, true );
        _setTableHeight( isTopGrid, variabilityProps.tableInformation );
    }
    vmVariabilityProps.setAtomicData ? vmVariabilityProps.setAtomicData( { ...variabilityProps } ) : vmVariabilityProps.update( { ...variabilityProps } );
};

/**
 * Adjust ViewModelObject/ViewModelTreeNode Props in Subject Section when authoring Matrix Rules
 * In Subject section for given Column Definition:
 * - Enable LOV entries for Family/Feature dispositions (this is to show dropdown in edit mode)
 * - Overwrite some TreeNode properties to accommodate FeatureDisposition Key value instead of selection state
 * For Property columns or SpecialBackground cells (no editable values associated), set property as not modifiable
 * @param {Object} treeNode input ViewModelTreeNode
 * @param {Object} columnDef column Definition
 * @param {Boolean} enforceUIValueUpdate flag set to true if uiValue update must be enforced
 */
export let setSubjectVmoPropsInSnOMatrixGridEditor = ( treeNode, columnDef, enforceUIValueUpdate ) => {
    if( !columnDef.isPropertyColumn && !treeNode.isSpecialBackgroundCell ) {
        treeNode.props[ columnDef.name ].hasLov = true;
        treeNode.props[ columnDef.name ].isEnabled = true;
        treeNode.props[ columnDef.name ].isArray = false;

        // Get Value and assign to VMO
        let featureDispositionsLov = appCtxService.getCtx( veConstants.CONFIG_CONTEXT_KEY ).featureDispositionsLov;
        let featureDisposition;
        if( treeNode.props[ columnDef.name ].dbValue[ 0 ] !== 0 ) {
            featureDisposition = _.find( featureDispositionsLov, { operatorCode: treeNode.props[ columnDef.name ].dbValue[ 0 ] } );
            assert( featureDisposition, 'Feature Disposition is not supported' );
        } else {
            // Setup temporary empty disposition
            featureDisposition = { lovKey: '', displayName: '', description: '', operatorCode: 0 };
        }
        let keyValue = featureDisposition.lovKey;
        let displayValue = featureDisposition.displayName;
        treeNode.props[ columnDef.name ].dbValue = [ featureDisposition.operatorCode ];
        treeNode.props[ columnDef.name ].displayValues = [ displayValue ];
        treeNode.props[ columnDef.name ].originalValue = keyValue;
        treeNode.props[ columnDef.name ].prevDisplayValues = [ displayValue ];
        treeNode.props[ columnDef.name ].value = keyValue;

        // Set uiValue only for leaf or expanded nodes
        // (this is to avoid overwriting summary value)
        // OR if flag is set to enforce the UI value update
        // -- please refer to LCS-939645 for a new constraint being added:
        // --- if families are collapsed, we need to enforce uiValue update or we will get a '0'
        if( treeNode.isLeaf || treeNode.isExpanded || enforceUIValueUpdate ) {
            treeNode.props[ columnDef.name ].uiValue = displayValue;
        }

        // Handle Edit Mode: nodes need to be rendered in editing state
        // When edit mode is active, disable edits on collapsed families
        if( appCtxService.getCtx( pca0Constants.IS_VARIANT_TREE_IN_EDIT_MODE ) ) {
            if( treeNode.isLeaf || treeNode.isExpanded ) {
                let vmo = viewModelObjectSvc.constructViewModelObjectFromModelObject( treeNode, 'EDIT' );
                let updatedVMO = viewModelObjectSvc.createViewModelObject( vmo, 'EDIT', null, treeNode );
                treeNode.props[ columnDef.name ].isEditable = true;
                treeNode.props[ columnDef.name ].isModifiable = true;
                treeNode.props[ columnDef.name ].isPropertyModifiable = true;
                _.merge( updatedVMO, treeNode );
            } else {
                treeNode.props[ columnDef.name ].isEditable = false;
                treeNode.props[ columnDef.name ].isModifiable = false;
                treeNode.props[ columnDef.name ].isPropertyModifiable = false;
            }
        }
    } else {
        treeNode.props[ columnDef.name ].isEditable = false;
        treeNode.props[ columnDef.name ].isModifiable = false;
        treeNode.props[ columnDef.name ].isPropertyModifiable = false;
    }

    // If the family is not single select ( multi-select ) or not optional ( mandatory ), disable edits for the cell.
    // Reason to disable edits for multi-select families is that multi-select families are by default optional. Hence,
    // we should not allow user to make such families as mandatory.
    // i.e. drop down should not appear for these cells
    if( treeNode.isFamily && ( !treeNode.isSingleSelect || !treeNode.isOptional ) ) {
        treeNode.props[ columnDef.name ].isPropertyModifiable = false;
        treeNode.props[ columnDef.name ].isEditable = false;
        treeNode.props[ columnDef.name ].isModifiable = false;
    }

    // Add/ Update the property ( isAddRangeNotSupported ) for the VMOs of the
    // subject section in Matrix grid
    if( treeNode.isEnumerated || treeNode.isFreeForm ) {
        treeNode.isAddRangeNotSupported = true;
    }

    // NOTE: Class 'aw-splm-tableCellTop' is preventing the text ellipsis to appear when column is resized.
    // However, this class is needed in Edit mode to correctly display dropdown
    // => Class must be removed when cell is not editable
    // if( !vmo.props[column.name].isEditable ) {
    //     cell.classList.remove( 'aw-splm-tableCellTop' );
    // }
};

/**
 * Filter objectUIDs (families/features) from grid.viewModelObjectMap to query for additional tree properties
 * @param {Object} gridViewModelObjectMap ViewModelObjectMap for the given grid
 * @returns {Array} list of Object UIDs
 */
export let getObjectUidsToLoadTreeProps = ( gridViewModelObjectMap ) => {
    // Remove elements where sourceType is not defined (e.g. Subject/Condition/Properties Information nodes)
    let objectUids = [];
    Object.entries( gridViewModelObjectMap ).forEach( ( [ objectID, vmo ] ) => {
        if( !_.isUndefined( _.get( vmo, 'sourceType' ) ) && vmo.sourceType !== '' ) {
            objectUids.push( objectID );
        }
    } );
    return objectUids;
};

export default exports = {
    getGridOptionFiltersForConstraintGrid,
    getSelectedObjectsForConstraintsGrid,
    handleDisplayModeChange,
    loadGridDataProvider,
    loadConstraintsColumns,
    updateColumnConfig,
    getGridTreeResult,
    getPropInfoFromSOAResponse,
    handleColumnArrange,
    createSplitColumn,
    addSplitColumnToGrid,
    addNewConstraintToGrid,
    setDisplayMode,
    updateNodeSummary,
    updateTopAndBottomTableHeight,
    setSubjectVmoPropsInSnOMatrixGridEditor,
    getObjectUidsToLoadTreeProps
};
