// Copyright (c) 2021 Siemens
import _ from 'lodash';
import AwObjectSetList from 'viewmodel/AwObjectSetListViewModel';
import AwObjectSetTable from 'viewmodel/AwObjectSetTableViewModel';
import AwReusableObjectSetTable from 'viewmodel/AwWalkerObjectSetReusableTableViewModel';
import { AwServerVisibilityToolbar } from 'js/AwServerVisibilityCommandBarService';
import xrtObjectSetSvc from 'js/xrtObjectSetService';
import eventBus from 'js/eventBus';
import browserUtils from 'js/browserUtils';
import { addPlacements } from 'js/commandConfigurationService';
import xrtUtilities from 'js/xrtUtilities';
import adapterService from 'js/adapterService';
import viewModelObjectService from 'js/viewModelObjectService';
import { isViewModelTreeNode } from 'js/awTableService';
import Debug from 'debug';
import tableSvc from 'js/splmTablePublishedService';


import AwPanelSection from 'viewmodel/AwPanelSectionViewModel';

const trace = new Debug( 'selection' );
const _displayModesMap = {
    List: 'listDisplay',
    Table: 'tableDisplay',
    Compare: 'compareDisplay',
    Images: 'thumbnailDisplay'
};
let xrtCommandAliasMap = {
    'com.teamcenter.rac.common.AddNew': 'Awp0ShowAddObject',
    'com.teamcenter.rac.common.AddReference': 'Awp0ShowAddObject',
    'com.teamcenter.rac.viewer.pastewithContext': 'Awp0Paste'
};

const _getCurrentDisplayMode = ( objsetdata, activeDisplay ) => {
    let objectSetViewMode = xrtUtilities.getCurrentObjectSetViewMode( objsetdata );
    let activeDisplayValue = _populateActiveDisplay( objsetdata, objectSetViewMode );

    if( activeDisplay ) {
        activeDisplayValue = activeDisplay.value;
    }

    return activeDisplayValue;
};

export const awObjectSetRenderFunction = ( props ) => {
    let {
        titlekey,
        displaytitle,
        viewModel,
        subPanelContext,
        firstPageUids,
        vmo,
        objsetdata,
        columns,
        objSetUri,
        fields,
        dpRef,
        operationType,
        xrtContext,
        objectSetInfo,
        editContextKey,
        isRefreshAllObjectSets,
        reload,
        selectionModel,
        totalFound,
        gridInfo,
        enablePropEdit,
        parentUid,
        caption,
        collapsed,
        useSection,
        elementRefList
    } = props;

    if( !objsetdata  ) {
        return;
    }

    const { data } = viewModel;
    const currentDisplayVal = _getCurrentDisplayMode( objsetdata );
    const objectSetRef = elementRefList.get( 'objectset' );

    let objectSetHeightAndWidthVal = {};
    let totalLoaded = firstPageUids ? firstPageUids.length : 0;
    if ( fields.objectSetState.totalLoaded !== null && fields.objectSetState.totalLoaded !== undefined ) {
        totalLoaded = fields.objectSetState.totalLoaded;
    }
    const isObjectSetSourceDCP = xrtUtilities.isObjectSetSourceDCP( objsetdata.source );
    const editContextKeyIn = editContextKey ? editContextKey : 'NONE';
    const selectionModelIn = selectionModel ? selectionModel : viewModel.selectionModels.objectSetSelectionModel;

    _setObjectSetHeightAndWidthInternal( { value: currentDisplayVal }, objsetdata, columns, totalLoaded, objectSetHeightAndWidthVal, editContextKeyIn, objectSetRef );

    if( data && data.context ) {
        // while changing display mode, reload the data from server
        if( data.context.currentDisplay !== fields.displayModeState.getValue().activeDisplay ) {
            data.reload = true;
        }
        if( data.context.currentDisplay !== fields.displayModeState.getValue().activeDisplay ||
            data.context.vmo.uid !== vmo.uid ||
            data.context.objectSetState !== fields.objectSetState || data.context.objectSetSource !== objsetdata.source ||
            data.context.selectionModel !== selectionModelIn ||
            data.context.selectionData !== fields.selectionData ) {
            data.context = xrtUtilities.buildCommandContext( objsetdata, fields.displayModeState, fields.objectSetState, currentDisplayVal,
                selectionModelIn, fields.selectionData, { titlekey, displaytitle, columns, vmo, subPanelContext, operationType,
                    dpRef, objSetUri, xrtContext, parentUid } );
        }
    }

    let enableReusableTable = false;
    if( gridInfo && gridInfo.enableReusableTable ) {
        enableReusableTable = true;
    }
    let showDropArea = true;
    if( objsetdata ) {
        showDropArea = !( objsetdata.showDropArea && objsetdata.showDropArea === 'false' );
    }
    objsetdata.showDropArea = showDropArea;
    const reloadIn = data.reload ? data.reload : reload;

    const getObjectSet = () => {
        // will be removed in 2412, if no selected objects mselected will be an empty object and ctx will populate the mselected
        let mselected;
        if( data.selectedObjects && data.selectedObjects.length > 0 ) {
            mselected = data.selectedObjects;
        }
        return <div className='aw-walker-objectset' ref={objectSetRef}>
            { data.placementTracker && !useSection ? <div className='aw-xrt-objectSetToolbar'>
                {/* To fully support server visibility in object sets this should pass local object set selection info */}
                <AwServerVisibilityToolbar key={JSON.stringify( data.placementTracker.placements )} firstAnchor='aw_objectSet' secondAnchor={objsetdata.id + ',aw_objectSet_right'}
                    reverseSecond orientation='HORIZONTAL' context={data.context} mselected={mselected}></AwServerVisibilityToolbar>
            </div> : null }
            <div className='aw-xrt-objectSetContent aw-layout-flexColumn aw-base-scrollPanel' style={objectSetHeightAndWidthVal}>
                {currentDisplayVal === 'listDisplay' ? <AwObjectSetList
                    selectionModel={selectionModelIn}
                    firstPageUids={firstPageUids}
                    selectionData={fields.selectionData}
                    vmo={vmo}
                    objectSetData={objsetdata}
                    operationType={operationType}
                    showCheckbox={fields.objectSetState.value.showCheckBox}
                    selectAll={fields.objectSetState.value.selectAll}
                    isObjectSetSourceDCP={isObjectSetSourceDCP}
                    objectSetInfo={objectSetInfo}
                    xrtContext={xrtContext}
                    reload={reloadIn}
                    isRefreshAllObjectSets={isRefreshAllObjectSets}
                    objectSetState={fields.objectSetState}
                    totalFound={totalFound}
                    parentUid={parentUid}
                    subPanelContext={subPanelContext}/> : ''}
                {currentDisplayVal === 'thumbnailDisplay' ? <AwObjectSetList
                    selectionModel={selectionModelIn}
                    firstPageUids={firstPageUids}
                    selectionData={fields.selectionData}
                    vmo={vmo}
                    objectSetData={objsetdata}
                    operationType={operationType}
                    showCheckbox={fields.objectSetState.value.showCheckBox}
                    selectAll={fields.objectSetState.value.selectAll}
                    isObjectSetSourceDCP={isObjectSetSourceDCP}
                    objectSetInfo={objectSetInfo}
                    isImage={true}
                    xrtContext={xrtContext}
                    reload={reloadIn}
                    isRefreshAllObjectSets={isRefreshAllObjectSets}
                    objectSetState={fields.objectSetState}
                    totalFound={totalFound}
                    parentUid={parentUid}
                    subPanelContext={subPanelContext}/> : ''}
                {currentDisplayVal === 'tableDisplay' && enableReusableTable ? <AwReusableObjectSetTable
                    selectionModel={selectionModelIn}
                    firstPageUids={firstPageUids}
                    selectionData={fields.selectionData}
                    vmo={vmo}
                    objectSetData={objsetdata}
                    operationType={operationType}
                    showCheckBox={fields.objectSetState.value.showCheckBox}
                    selectAll={fields.objectSetState.value.selectAll}
                    objectSetUri={objSetUri}
                    columns={columns}
                    objectSetInfo={objectSetInfo}
                    dpRef={dpRef}
                    xrtContext={xrtContext}
                    reload={reloadIn}
                    editContextKey={editContextKeyIn}
                    isRefreshAllObjectSets={isRefreshAllObjectSets}
                    objectSetState={fields.objectSetState}
                    totalFound={totalFound}
                    gridInfo={gridInfo}
                    enablePropEdit={enablePropEdit}
                    parentUid={parentUid}/> : ''}
                {currentDisplayVal === 'tableDisplay' && !enableReusableTable ? <AwObjectSetTable
                    selectionModel={selectionModelIn}
                    firstPageUids={firstPageUids}
                    selectionData={fields.selectionData}
                    vmo={vmo}
                    objectSetData={objsetdata}
                    operationType={operationType}
                    showCheckBox={fields.objectSetState.value.showCheckBox}
                    selectAll={fields.objectSetState.value.selectAll}
                    objectSetUri={objSetUri}
                    columns={columns}
                    objectSetInfo={objectSetInfo}
                    dpRef={dpRef}
                    xrtContext={xrtContext}
                    reload={reloadIn}
                    editContextKey={editContextKeyIn}
                    isRefreshAllObjectSets={isRefreshAllObjectSets}
                    objectSetState={fields.objectSetState}
                    totalFound={totalFound}
                    gridInfo={gridInfo}
                    enablePropEdit={enablePropEdit}
                    parentUid={parentUid}
                    subPanelContext={subPanelContext}/> : ''}
                { currentDisplayVal === 'compareDisplay' && enableReusableTable ? <AwReusableObjectSetTable
                    selectionModel={selectionModelIn}
                    firstPageUids={firstPageUids}
                    selectionData={fields.selectionData}
                    vmo={vmo}
                    objectSetData={objsetdata}
                    operationType={operationType}
                    showCheckBox={fields.objectSetState.value.showCheckBox}
                    objectSetUri={objSetUri}
                    columns={columns}
                    objectSetInfo={objectSetInfo}
                    dpRef={dpRef}
                    isCompareTable={true}
                    xrtContext={xrtContext}
                    reload={reloadIn}
                    editContextKey={editContextKeyIn}
                    isRefreshAllObjectSets={isRefreshAllObjectSets}
                    objectSetState={fields.objectSetState}
                    totalFound={totalFound}
                    gridInfo={gridInfo}
                    enablePropEdit={enablePropEdit}
                    parentUid={parentUid}/> : '' }
                { currentDisplayVal === 'compareDisplay' && !enableReusableTable ? <AwObjectSetTable
                    selectionModel={selectionModelIn}
                    firstPageUids={firstPageUids}
                    selectionData={fields.selectionData}
                    vmo={vmo}
                    objectSetData={objsetdata}
                    operationType={operationType}
                    showCheckBox={fields.objectSetState.value.showCheckBox}
                    objectSetUri={objSetUri}
                    columns={columns}
                    objectSetInfo={objectSetInfo}
                    dpRef={dpRef}
                    isCompareTable={true}
                    xrtContext={xrtContext}
                    reload={reloadIn}
                    editContextKey={editContextKeyIn}
                    isRefreshAllObjectSets={isRefreshAllObjectSets}
                    objectSetState={fields.objectSetState}
                    totalFound={totalFound}
                    gridInfo={gridInfo}
                    enablePropEdit={enablePropEdit}
                    parentUid={parentUid}
                    subPanelContext={subPanelContext}/> : '' }
            </div>
        </div>;
    };

    const getKey = ( placementTracker ) => {
        return placementTracker?.placements ? JSON.stringify( placementTracker.placements ) : undefined;
    };

    if( useSection ) {
        // wrap objectSet in section
        return <AwPanelSection key={getKey( data?.placementTracker )} caption={caption} titlekey={titlekey} collapsed={collapsed} context={data.context}
            anchor={'aw_objectSetSection,' + objsetdata.id} anchorPosition='RIGHT' name={props.name}>
            { getObjectSet() }
        </AwPanelSection>;
    }

    return getObjectSet();
};

export const initialize = ( objsetdata, displayModeState, objectSetState, selectionModel, placementTrackerIn, selectionData,
    { titlekey, displaytitle, columns, vmo, subPanelContext, operationType, dpRef, objSetUri, xrtContext, parentUid }  ) => {
    let showDropArea = true;
    let currentDisplay = null;
    let newDisplayModeState = { ...displayModeState.getValue() };
    if( objsetdata ) {
        /**
         * Add compare display mode to displayModes because compare is a client side option and
         * not coming from XRT.
         */
        objsetdata.displayModes[ _displayModesMap.Compare ] = objsetdata.displayModes[ _displayModesMap.Table ];
        showDropArea = !( objsetdata.showDropArea && objsetdata.showDropArea === 'false' );

        currentDisplay = _getCurrentDisplayMode( objsetdata );

        newDisplayModeState.activeDisplay = currentDisplay;
    }
    // Generate placements specific to the current object set.
    const dynamicPlacements = objsetdata.commands.map( function( command, idx ) {
        return {
            id: xrtCommandAliasMap[ command.commandId ] || command.commandId,
            priority: idx * 10,
            uiAnchor: objsetdata.id
        };
    } );

    if( placementTrackerIn ) {
        placementTrackerIn.remove();
    }
    const placementTracker = addPlacements( dynamicPlacements );

    const context = xrtUtilities.buildCommandContext(  objsetdata, displayModeState, objectSetState, currentDisplay, selectionModel, selectionData, { titlekey, displaytitle, columns,
        vmo, subPanelContext, operationType, dpRef, objSetUri, xrtContext, parentUid } );

    return {
        displayModeState: newDisplayModeState,
        showDropArea,
        placementTracker,
        context
    };
};

export const cleanup = ( placementTracker ) => {
    if( placementTracker ) {
        placementTracker.remove();
    }
};

const _populateActiveDisplay = ( objsetdata, objectSetViewMode ) => {
    let activeDisplay = _displayModesMap.List;
    if( objectSetViewMode && objsetdata.displayModes[ objectSetViewMode ] ) {
        activeDisplay = objectSetViewMode;
    } else if( objsetdata.defaultDisplay ) {
        activeDisplay = objsetdata.defaultDisplay;
    }
    return activeDisplay;
};

/**
 * Set Objectset height and width
 */
const _setObjectSetHeightAndWidthInternal = ( activeDisplay, objsetdata, columns, totalLoaded, objectSetHeightAndWidthVal, editContextKeyIn, objectSetRef ) => {
    // LCS-138303 - Performance tuning for 14 Objectset Table case - implementation
    // - Move height calcluation logic to separate function without timeout.
    // - Add logic for stop event publish when height is not changed.
    // - We can tune it later by deprecate _setObjectSetHeightAndWidth - don't see any
    //   reason we need a $timout here from all callers in this file
    var newHeight = xrtObjectSetSvc.calculateObjectsetHeight( activeDisplay, objsetdata, columns, totalLoaded, objectSetRef );
    var gridid = `${xrtUtilities.generateGridIdForObjectset( editContextKeyIn )}` + objsetdata.id + '_Provider';
    if( activeDisplay.value === 'compareDisplay' ) {
        gridid += '_compare';
    }

    if( objectSetRef?.current?.getElementsByClassName( tableSvc.CLASS_TABLE )[0]  && activeDisplay.value === 'tableDisplay' ) {
        tableSvc.setContainerHeight( objectSetRef?.current?.getElementsByClassName( tableSvc.CLASS_TABLE )[0], newHeight - 5 );
    }
    objectSetHeightAndWidthVal.maxHeight = newHeight + 'px';
    objectSetHeightAndWidthVal.width = browserUtils.isIE ? 'calc(100% - 10px)' : '100%';
};

export const handleFocusChange = ( localSelectionData, focusComponent, selectionModel ) => {
    if( focusComponent && localSelectionData._modelId
        && localSelectionData._modelId !== focusComponent && selectionModel
        && selectionModel.getSelection().length > 0 ) {
        selectionModel.selectNone();
    }

    if( focusComponent === 'clear' && selectionModel.getSelection().length > 0 ) {
        selectionModel.selectNone();
    }
};

export const handleSelectionChange = ( localSelectionData, parentSelectionData, selectionModel ) => {
    if( !_.isEmpty( localSelectionData ) ) {
        let baseSelection;
        let relationContext;
        relationContext = xrtUtilities.getRelationInfo( localSelectionData, baseSelection );
        var adaptedObjsPromise = adapterService.getAdaptedObjects( localSelectionData.selected );
        adaptedObjsPromise.then( function( adaptedObjs ) {
            var selectedObjects = [];
            _.forEach( adaptedObjs, function( adaptedObject ) {
                if( adaptedObject ) {
                    if( viewModelObjectService.isViewModelObject( adaptedObject ) ) {
                        selectedObjects.push( adaptedObject );
                    } else if( isViewModelTreeNode( adaptedObject ) ) {
                        selectedObjects.push( adaptedObject );
                    } else {
                        selectedObjects.push( viewModelObjectService
                            .constructViewModelObjectFromModelObject( adaptedObject, 'EDIT' ) );
                    }
                }
            } );

            parentSelectionData && parentSelectionData.update( {
                selected: selectedObjects,
                relationInfo: relationContext,
                _modelId: localSelectionData._modelId,
                id: localSelectionData.id
            } );

            trace( 'AwXRT2 selectionData: ', localSelectionData );
        } );
    }
};

export const handleUpdatedSelection = async( localSelectionData ) => {
    return await adapterService.getAdaptedObjects( localSelectionData.selected );
};

export const handleActiveComponentChange = ( localSelectionData,  isSublocationActive, parentSelectionModel, localPWASelectionModel ) => {
    if( !_.isEmpty( localSelectionData ) ) {
        const inUseSelectionModel = parentSelectionModel ? parentSelectionModel : localPWASelectionModel;
        if ( !isSublocationActive ) {
            if ( localSelectionData.selected.length > 0  && inUseSelectionModel.isSelectionModelActivated() ) {
                inUseSelectionModel.setSelectionModelActivated( false );
            }
        } else{
            if ( localSelectionData.selected.length > 0 && !inUseSelectionModel.isSelectionModelActivated() ) {
                inUseSelectionModel.setSelectionModelActivated( true );
            }
        }
    }
};

export default {
    awObjectSetRenderFunction,
    initialize,
    cleanup,
    handleFocusChange,
    handleSelectionChange,
    handleActiveComponentChange,
    handleUpdatedSelection
};
