// Copyright (c) 2023 Siemens

/**
 * @module js/solutionVariantTableService
 */
import appCtxSvc from 'js/appCtxService';
import AwPromiseService from 'js/awPromiseService';
import cdm from 'soa/kernel/clientDataModel';
import occmgmtBackingObjProviderSvc from 'js/aceBackingObjectProviderService';
import uwPropertyService from 'js/uwPropertyService';
import _ from 'lodash';
import soaSvc from 'soa/kernel/soaService';
import tcVmoService from 'js/tcViewModelObjectService';
import cmm from 'soa/kernel/clientMetaModel';
import localeService from 'js/localeService';

/**
  * ***********************************************************<BR>
  * Define external API<BR>
  * ***********************************************************<BR>
  */
var exports = {};

let _reuse = null;
let _pendingSolutionVariant = null;
let _falseLocalized = null;
let _trueLocalized = null;

let getLocalizedMessage = function() {
    if( localeService ) {
        localeService.getTextPromise( 'SolutionVariantConstants' ).then(
            function( textBundle ) {
                _reuse = textBundle.reuse;
                _pendingSolutionVariant = textBundle.pendingSolutionVariant;
                _falseLocalized = textBundle.false;
                _trueLocalized = textBundle.true;
            } );
    }
};

getLocalizedMessage();

export const postProcessGetSVRandSolVarSOA = ( outInfo ) => {
    let vmRows = [];
    for( let indx = 0; indx < outInfo.length; indx++ ) {
        let vmObject = {};
        if( outInfo[ indx ].svrToSolutionVariants[ 1 ][ 0 ] && outInfo[ indx ].svrToSolutionVariants[ 1 ][0][ 0 ]
        && outInfo[ indx ].svrToSolutionVariants[ 1 ][ 0 ][0].svItemRevision.uid !== cdm.NULL_UID ) {
            vmObject.uid = vmObject.svUID = outInfo[ indx ].svrToSolutionVariants[ 1 ][ 0 ][0].svItemRevision.uid;
            vmRows.push( vmObject );
        }
    }
    return vmRows;
};

export let CreateMultilevelSolutionVariants = function( selectedObjects, rootElement, pwaSelection, runInBackground ) {
    let deferred = AwPromiseService.instance.defer();
    let CreateModularSV  = "0";
    if (rootElement !== pwaSelection)
    {
        CreateModularSV = "1";
    }
    getBOMLineUids( [ pwaSelection ] ).then( function( bomLineUid ) {
        let inputData = createMultiLevelBulkSVCreateInput( bomLineUid, selectedObjects, CreateModularSV, runInBackground );
        soaSvc.postUnchecked( 'StructureManagement-2023-06-SolutionVariantManagement', 'createMultilevelMultiVRSolVariant', inputData ).then(
            function( response ) {
                return deferred.resolve( response );
            } );
    } );
    return deferred.promise;
};

/**
  * @constructor
  */
var IModelObject = function( uid, type ) {
    this.uid = uid;
    this.type = type;
};

export let createMultiLevelBulkSVCreateInput = function( bomLineUid, selectedObjects, CreateModularSV, runInBackground ) {
    let _configPreferences = {
        StopOnError: '0',
        DryRun: '0',
        NumberOfLinesToProcess: '0',
        allLevel: '1',
        runInBackground: '0',
        CreateModularSV: CreateModularSV
    };

    if ( runInBackground ) {
        _configPreferences.runInBackground = '1';
    }
    let variantRules = [];
    for ( var i = 0; i < selectedObjects.length; i++ ) {
        variantRules.push( new IModelObject( selectedObjects[i].svrUID, 'unknownType' )  );
    }
    return {
        createMultilevelSVInputList: [ {
            createSVItemInput: {
                genericBOMLine: {
                    uid: bomLineUid
                },
                createSVItemInfo: {
                    svCategoryType: 2,
                    createSVItemDesc: {
                        boName: 'Item'
                    }
                }
            },
            mappedSVBOMLineUID: '',
            bomLineLevel: 0
        } ],
        createMultilevelSVConfigParam: {
            pcaVariantRules: variantRules,
            configPreferences: _configPreferences
        }
    };
};

let updateBOMLineVariantRuleInput = function( bomLineUid, selectedObjects, currProductContextInfo, runInBackground ) {
    let _configPreferences = {
        StopOnError: 'False',
        runInBackground: 'False',
        multilevel: 'True'
    };
    if ( runInBackground ) {
        _configPreferences.runInBackground = 'True';
    }
    let currentRevRule = currProductContextInfo.props.awb0CurrentRevRule.dbValues[0];

    var updateSVItemInputList = [ {

        genericBOMLine: {
            uid: bomLineUid
        }
    } ];
    updateSVItemInputList[0].reuseSVItemRevList = [];
    for ( var i = 0; i < selectedObjects.length; i++ ) {
        updateSVItemInputList[0].reuseSVItemRevList.push( new IModelObject( selectedObjects[i].svItemRevUID, 'unknownType' )  );
    }
    return {
        updateSVItemInputList,
        revRuleToUseInUpdate: {
            uid: currentRevRule
        },
        configPreferences: _configPreferences
    };
};

export let updateReuseSolutionVariants = function( selectedObjects, occMgmtContext, runInBackground ) {
    let deferred = AwPromiseService.instance.defer();
    let viewModelObjects = occMgmtContext.pwaSelection[0];
    getBOMLineUids( [ viewModelObjects ] ).then( function( bomLineUid ) {
        let inputData = updateBOMLineVariantRuleInput( bomLineUid, selectedObjects, occMgmtContext.productContextInfo, runInBackground );
        soaSvc.postUnchecked( 'StructureManagement-2023-06-SolutionVariantManagement', 'updateMultilevelReuseSolVariants', inputData ).then(
            function( response ) {
                if ( !response.ServiceData.partialErrors ) {
                    //refresh table
                }
                return deferred.resolve( response );
            } );
    } );
    return deferred.promise;
};

export let getVariantRulesAndSolVariants = function( sortCriteria, filterInfo, rootElement, selection, spageID ) {
    let deferred = AwPromiseService.instance.defer();
    if ( spageID === 'tc_xrt_SolutionVariants' || spageID === 'tc_xrt_color' ) {
        getBOMLineUids( [ rootElement ] ).then( function( topid ) {
            getBOMLineUids( [ selection ] ).then( function( bomLineUid ) {
                let svCtx = appCtxSvc.getCtx( 'SVContext' );
                if( !svCtx.hasSolutionVariant ) {
                    svCtx.hasSolutionVariant = '';
                    appCtxSvc.updateCtx( 'SVContext', svCtx );
                }
                let inputData = getVariantRulesAndSolVariantsInput( bomLineUid, topid, svCtx.hasSolutionVariant, sortCriteria, filterInfo );
                soaSvc.postUnchecked( 'Internal-StructureManagement-2023-06-SolutionVariantManagement', 'getVariantRulesAndSolVariants', inputData ).then(
                    function( response ) {
                        return deferred.resolve( response.outInfo );
                    } );
            } );
        } );
    }
    return deferred.promise;
};

export let getVariantRulesAndSolVariantsInput = function( bomLineUid, topLineUid, hasSolutionVariant, sortCriteria, filterInfo ) {
    let sortingInfo = {};
    if ( sortCriteria[0] ) {
        sortingInfo.propName = sortCriteria[0].fieldName;
        sortingInfo.className = 'ItemRevision';
        if ( sortCriteria[0].sortDirection === 'ASC' ) {
            sortingInfo.sortOrder = 'ASCEND';
        } else if ( sortCriteria[0].sortDirection === 'DESC' ) {
            sortingInfo.sortOrder = 'DESCEND';
        }
    }
    let isValidAndComplete = '';
    if ( filterInfo && filterInfo[0] && filterInfo[0].values[0].toUpperCase() === _trueLocalized.toUpperCase() ) {
        isValidAndComplete = 'True';
    } else if ( filterInfo && filterInfo[0] && filterInfo[0].values[0].toUpperCase() === _falseLocalized.toUpperCase() ) {
        isValidAndComplete = 'False';
    }
    return {
        input:{
            inputObjects: [ {
                svSearchForBOMLine:{
                    uid: bomLineUid
                },
                variantRuleSourceBOMLine: {
                    uid: topLineUid
                },
                inputVariantRules: []
            } ],
            filterInfo: [ {
                vrValidAndCompleteCheck: isValidAndComplete,
                hasSolutionVariant: hasSolutionVariant,
                //sending reuse always now as we do not support managed or unmanaged in AW right now
                svSourceCategory : "Reuse"
            } ],
            sortingInfo: sortingInfo,
            cursor: {
                pageAction: 'NEXT'
            },
            pageSize: 0,
            columnConfigInput: {}
        }
    };
};
export const getVariantRulesFromSOAOutput = ( outInfo ) => {
    let variantRules = [];
    for( let indx = 0; indx < outInfo.length; indx++ ) {
        if (outInfo[indx].svrToSolutionVariants[ 0 ][ 0 ].uid !== cdm.NULL_UID ){
            variantRules.push( outInfo[indx].svrToSolutionVariants[ 0 ][ 0 ] );
        }
    }
    return variantRules;
};

export let registerSVCtx = function() {
    appCtxSvc.registerCtx( 'SVContext', {
        runInBackground: '',
        SVTableView: ''
    } );
};



export let cleanupSVContext = function() {
    appCtxSvc.unRegisterCtx( 'SVContext' );
};

export let processColumns = function( data, clientColumns, columnConfig ) {
    let mergedColumns = [];
    let result = [];
    //This populates the client columns the first time we open the table
    //Don't want to call this after that or we will overwrite some stuff
    if(columnConfig.columns[0].propertyName !== 'object_string')
    {
        mergedColumns = clientColumns.concat( columnConfig.columns );
    }
    else
    {
        mergedColumns = columnConfig.columns;
    }
    //hard coding values for client columns
    //this ensures column order and keeps certain functionality turned off for each column
    _.forEach( mergedColumns, function( cols ) {
        cols.isTableCommand = false;
        if( cols.propertyName !== 'object_string') {
            cols.isFilteringEnabled = false;
            cols.isFrozen = false;
            cols.pinnedLeft = false;
        }
        else
        {
            cols.isTableCommand = true;
            cols.isFrozen = true;
            cols.pinnedLeft = true;
            cols.isFilteringEnabled = false;
            cols.enableSorting = false;
        }
        result.push( cols );
    } );
    columnConfig.columns = result;
    columnConfig.clientColumns = clientColumns;
    let clientData = prepareClientColumns( data, clientColumns );
    let mergedData = mergeClientAndServerColumns( clientData, data.loadColumnInput, data.data.i18n );

    data.dataProviders.SVDataProvider.viewModelCollection.loadedVMObjects = mergedData;
    data.dataProviders.SVDataProvider.columnConfig = columnConfig;
    return data.dataProviders.SVDataProvider;
};

//prepare the client columns for merging
//The format of searchResults has an array of mapped SVRs to Solution Variants
//Index 0 of svrToSolutionVariants is the SVR
//Index 1 of svrToSolutionVariants is the Solution Variant
export const prepareClientColumns = ( data ) => {
    let vmRows = [];
    for( let indx = 0; indx < data.searchResults.length; indx++ ) {
        if( data.searchResults[ indx ].svrToSolutionVariants[ 1 ] && data.searchResults[ indx ].svrToSolutionVariants[ 1 ][0] ) {
            let props = {};
            let vmObject = tcVmoService.createViewModelObjectById( data.searchResults[ indx].svrToSolutionVariants[ 1 ][0][ 0 ].svItemRevision.uid );
            vmObject.svItemRevUID = data.searchResults[ indx].svrToSolutionVariants[ 1 ][0][ 0 ].svItemRevision.uid;
            if( data.searchResults[ indx].svrToSolutionVariants[ 0 ].length > 0 && data.searchResults[ indx].svrToSolutionVariants[ 0 ][ 0 ].uid !== cdm.NULL_UID ) {
                if( data.searchResults[ indx ].svrToSolutionVariants[ 0 ][ 0 ].props.object_name ) {
                    props.variantRule = uwPropertyService.createViewModelProperty( 'variantRule', 'variantRule', 'STRING', data.searchResults[ indx ].svrToSolutionVariants[ 0 ][ 0 ].props.object_name.uiValues[0], [ data.searchResults[ indx ].svrToSolutionVariants[ 0 ][ 0 ].props.object_name.uiValues[0] ] );
                    vmObject.svrUID = data.searchResults[ indx ].svrToSolutionVariants[ 0 ][ 0 ].uid;
                    if( data.searchResults[ indx].svrToSolutionVariants[ 1 ][0][ 0 ].sourceModifiedProps.isVRValidAndComplete === '0' ) {
                        props.isVRValidAndComplete = uwPropertyService.createViewModelProperty( 'isVRValidAndComplete', 'isVRValidAndComplete', 'STRING',  'False', [ _falseLocalized ] );
                    } else if( data.searchResults[ indx].svrToSolutionVariants[ 1 ][0][ 0 ].sourceModifiedProps.isVRValidAndComplete === '1' ) {
                        props.isVRValidAndComplete = uwPropertyService.createViewModelProperty( 'isVRValidAndComplete', 'isVRValidAndComplete', 'STRING', 'True', [ _trueLocalized ] );
                    }
                }
            }
            if( data.searchResults[ indx].svrToSolutionVariants[ 1 ][ 0 ].length > 0 ) {
                if( data.searchResults[ indx].svrToSolutionVariants[ 1 ][0][ 0 ].svItemRevision.uid !== cdm.NULL_UID ) {
                    if( data.searchResults[ indx].svrToSolutionVariants[ 1 ][0][ 0 ].sourceModifiedProps.isSourceModified === '0' ) {
                        props.isSourceModified = uwPropertyService.createViewModelProperty( 'isSourceModified', 'isSourceModified', 'STRING',  'False', [ _falseLocalized ] );
                    } else if( data.searchResults[ indx].svrToSolutionVariants[ 1 ][0][ 0 ].sourceModifiedProps.isSourceModified === '1' ) {
                        props.isSourceModified = uwPropertyService.createViewModelProperty( 'isSourceModified', 'isSourceModified', 'STRING', 'True', [ _trueLocalized ] );
                    }
                    for ( let indy = 0; indy < data.loadColumnInput.length; indy++ ) {
                        if( data.searchResults[ indx].svrToSolutionVariants[ 0 ].length > 0 && data.searchResults[ indx].svrToSolutionVariants[ 0 ][ 0 ].uid !== cdm.NULL_UID ) {
                            if( data.searchResults[ indx].svrToSolutionVariants[ 1 ][0][ 0 ].svItemRevision.uid === data.loadColumnInput[indy].uid && data.loadColumnInput[indy].props.variantRule ) {
                                data.loadColumnInput[indy].props.variantRule.dbValue = data.searchResults[ indx ].svrToSolutionVariants[ 0 ][ 0 ].props.object_name.uiValues[0];
                                data.loadColumnInput[indy].props.variantRule.uiValue = data.searchResults[ indx ].svrToSolutionVariants[ 0 ][ 0 ].props.object_name.uiValues[0];
                            }
                            if( data.searchResults[ indx].svrToSolutionVariants[ 1 ][0][ 0 ].sourceModifiedProps.isVRValidAndComplete === '0' && data.loadColumnInput[indy].props.isVRValidAndComplete ) {
                                data.loadColumnInput[indy].props.isVRValidAndComplete.displayValue = _falseLocalized;
                            } else if( data.searchResults[ indx].svrToSolutionVariants[ 1 ][0][ 0 ].sourceModifiedProps.isVRValidAndComplete === '1' && data.loadColumnInput[indy].props.isVRValidAndComplete ) {
                                data.loadColumnInput[indy].props.isVRValidAndComplete.uiValue = _trueLocalized;
                            }
                            if( data.searchResults[ indx].svrToSolutionVariants[ 1 ][0][ 0 ].sourceModifiedProps.isSourceModified === '0' && data.loadColumnInput[indy].props.isSourceModified ) {
                                data.loadColumnInput[indy].props.isSourceModified.uiValue = _falseLocalized;
                            } else if( data.searchResults[ indx].svrToSolutionVariants[ 1 ][0][ 0 ].sourceModifiedProps.isSourceModified === '1' && data.loadColumnInput[indy].props.isSourceModified ) {
                                data.loadColumnInput[indy].props.isSourceModified.uiValue = _trueLocalized;
                            }
                        }
                        if( data.searchResults[ indx].svrToSolutionVariants[ 1 ][0][ 0 ].sourceModifiedProps.isUsageAddedAsSibling === '0' && data.loadColumnInput[indy].props.isUsageAddedAsSibling ) {
                            data.loadColumnInput[indy].props.isUsageAddedAsSibling.uiValue = 'False';
                        } else if( data.searchResults[ indx].svrToSolutionVariants[ 1 ][0][ 0 ].sourceModifiedProps.isUsageAddedAsSibling === '1' && data.loadColumnInput[indy].props.isUsageAddedAsSibling ) {
                            data.loadColumnInput[indy].props.isUsageAddedAsSibling.uiValue = 'True';
                        }
                    }
                }
                if( data.searchResults[ indx].svrToSolutionVariants[ 1 ][0][ 0 ].sourceModifiedProps.isUsageAddedAsSibling === '0' ) {
                    props.isUsageAddedAsSibling = uwPropertyService.createViewModelProperty( 'isUsageAddedAsSibling', 'isUsageAddedAsSibling', 'STRING', 'False', [ 'False' ] );
                } else if( data.searchResults[ indx].svrToSolutionVariants[ 1 ][0][ 0 ].sourceModifiedProps.isUsageAddedAsSibling === '1' ) {
                    props.isUsageAddedAsSibling = uwPropertyService.createViewModelProperty( 'isUsageAddedAsSibling', 'isUsageAddedAsSibling', 'STRING', 'True', [ 'True' ] );
                }
            }
            vmObject.props = props;
            vmRows.push( vmObject );
        }
    }
    return vmRows;
};

const mergeClientAndServerColumns = ( clientColumns, serverColumns, i18n ) => {
    let mergedColumns = {};
    let columns = [];
    let result = Object.assign( columns, clientColumns );
    let count = 1;
    for( let indx = 0; indx < result.length; indx++ ) {
        if( result[indx].svItemRevUID !== cdm.NULL_UID ) {
            for( let indy = 0; indy < serverColumns.length; indy++ ) {
                if( result[indx].svItemRevUID === serverColumns[indy].uid ) {
                    mergedColumns = {
                        ...serverColumns[indy].props,
                        ...result[indx].props
                    };
                    if ( mergedColumns['REF(Smc0SolutionVariantSource,ItemRevision).GRM(Smc0VariantSourceInfoReln,Smc0SolutionVarSourceInfo).smc0SolutionVariantCategory'] &&
                        mergedColumns['REF(Smc0SolutionVariantSource,ItemRevision).GRM(Smc0VariantSourceInfoReln,Smc0SolutionVarSourceInfo).smc0SolutionVariantCategory'].uiValue === '2' ) {
                        mergedColumns['REF(Smc0SolutionVariantSource,ItemRevision).GRM(Smc0VariantSourceInfoReln,Smc0SolutionVarSourceInfo).smc0SolutionVariantCategory'].uiValue = _reuse;
                    }

                    result[indx].props = mergedColumns;
                }
            }
        } else {
            //Keep db value as 'Pending' in Eng which is used in conditions
            result[indx].props.object_string = uwPropertyService.createViewModelProperty( 'object_string', 'object_string', 'STRING', 'Pending', [ _pendingSolutionVariant ] );
        }
        result[indx].alternateID = count;
        result[indx].uid = result[indx].svItemRevUID;
        result[indx].modelType = cmm.getType( "ItemRevision");
        count++;
    }
    return result;
};

export let displayMultiselectParameters = function( commandContext  ) {
    commandContext.dataProvider.showCheckBox = true;
};

export const handleSelectionMode = ( commandContext, multiSelectEnabled ) => {
    if ( commandContext.showCheckBox && commandContext.showCheckBox.update ) {
        commandContext.showCheckBox.update( multiSelectEnabled );
    }
};

/**
  * Async function to get the backing object's for input viewModelObject's.
  * viewModelObject's should be of type Awb0Element.
  * @param {Object} viewModelObjects - of type Awb0Element
  * @return {Promise} A Promise that will be resolved with the requested backing object's when the data is available.
  *
  */
let getBOMLineUids = function( viewModelObjects ) {
    let deferred = AwPromiseService.instance.defer();
    occmgmtBackingObjProviderSvc.getBackingObjects( viewModelObjects ).then( function( response ) {
        return deferred.resolve( response[0].uid );
    } );
    return deferred.promise;
};

export const updateSVTableSelection = function( dataProvider, vrUID ) {
    const result = dataProvider.viewModelCollection.loadedVMObjects.find(({ svrUID }) => svrUID === vrUID);
    dataProvider.selectionModel.setSelection(result);
    return dataProvider;
};

export let saveColumnConfig = async function( clientColumns, columns, clientScopeURI, columnConfigId, scope, scopeName ) {
    let deferred = AwPromiseService.instance.defer();
    if( columns[ 0 ].propertyName === 'object_string') {
        columns.splice(0, clientColumns.length);
    }
    let saveColumnConfigInput = { columnConfigurations :  [{
        columns: columns,
        clientScopeURI: clientScopeURI,
        columnConfigId: columnConfigId,
        scope: scope,
        scopeName: scopeName
    }]
    };
    return soaSvc.post( 'Internal-AWS2-2023-06-UiConfig', 'saveUIColumnConfigs2', saveColumnConfigInput ).then(
        function( response ) {
            return deferred.resolve( response );
        }
    );
};

export let resetColumnConfig = async function( data, getOrResetUiConfigsIn ) {
    let deferred = AwPromiseService.instance.defer();
    let getOrResetUiConfigsInput = { getOrResetUiConfigsIn };
    let output = {};
    await soaSvc.post( 'Internal-AWS2-2023-06-UiConfig', 'getOrResetUIColumnConfigs4', getOrResetUiConfigsInput ).then( function( response ) {
        output = processColumns(data, data.clientColumns, response.columnConfigurations[0].columnConfigurations[0]);
    } );

    deferred.resolve( {
        columnConfigurations: {
            columns: output.cols,
            columnConfigId: data.dataProviders.SVDataProvider.columnConfig.columnConfigId,
            objectSetUri: getOrResetUiConfigsIn[0].columnConfigQueryInfos[0].clientScopeURI
        }
    } );
    return deferred.promise;
};

export let getTableViewModelProperties = function( nodes, context, overriddenPropertyPolicy ) {
    if( nodes.length !== 0 ) {
        return tcVmoService.getTableViewModelProperties( nodes, context ).then(
            function( response ) {
                response.output.columnConfig.clientScopeURI = context.clientScopeURI;
                return response.output.columnConfig;
            },
            function( error ) {
                return error;
            }
        );
    }
    var missingUids = [];
    var clientScope = context.clientScopeURI ? context.clientScopeURI : '';
    var clientName = context.clientName ? context.clientName : '';
    var typesForArrange = context.typesForArrange ? context.typesForArrange : [];
    var columnsToExclude = context.columnsToExclude ? context.columnsToExclude : [];
    var operationType = context.operationType ? context.operationType : 'Union';
    _.forEach( nodes, function( vmNode ) {
        // check cache before fetching?
        missingUids.push( vmNode.uid );
    } );
    let addedColumnNames = [];
    if( context && context.addedColumnNames && context.addedColumnNames.length > 0 ) {
        addedColumnNames = context.addedColumnNames;
    }
    var input = {
        input: {
            objectUids: missingUids,
            columnConfigInput: {
                clientName: clientName,
                hostingClientName: '',
                clientScopeURI: clientScope,
                operationType: operationType,
                columnsToExclude: columnsToExclude
            },
            requestPreference: {
                typesToInclude: typesForArrange,
                columnsToInflate: addedColumnNames
            }
        }
    };

    return soaSvc.post( 'Internal-AWS2-2023-06-DataManagement', 'getTableViewModelProperties2', input, overriddenPropertyPolicy )
    .then( function( response ) {
        return response.output.columnConfig;
    } );
};

export default exports = {
    postProcessGetSVRandSolVarSOA,
    updateReuseSolutionVariants,
    CreateMultilevelSolutionVariants,
    getVariantRulesAndSolVariants,
    getVariantRulesFromSOAOutput,
    registerSVCtx,
    cleanupSVContext,
    processColumns,
    displayMultiselectParameters,
    handleSelectionMode,
    updateSVTableSelection,
    saveColumnConfig,
    resetColumnConfig,
    getTableViewModelProperties
};

