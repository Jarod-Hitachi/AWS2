// @<COPYRIGHT>@
// ==================================================
// Copyright 2023.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

/**
 * @module js/epChangeSummaryPanelService
 */
import appCtxSvc from 'js/appCtxService';
import epLoadChangeSummaryService from 'js/epLoadChangeSummaryService';
import propertyPolicySvc from 'soa/kernel/propertyPolicyService';
import { constants as epBvrConstants } from 'js/epBvrConstants';
import { constants as epLoadConstants } from 'js/epLoadConstants';
import epLoadInputHelper from 'js/epLoadInputHelper';
import epLoadService from 'js/epLoadService';
import mfeViewModelUtils from 'js/mfeViewModelUtils';
import cdm from 'soa/kernel/clientDataModel';
import { constants as epChangeTypeConstants } from 'js/epChangeTypeConstants';
import _ from 'lodash';
import epObjectPropertyCacheService from 'js/epObjectPropertyCacheService';
import listBoxService from 'js/listBoxService';
import mfeTypeUtils from 'js/utils/mfeTypeUtils';
import tileInstance from 'js/epChangeSummaryTileInstance';
import saveInputWriterService from 'js/saveInputWriterService';
import epSaveService from 'js/epSaveService';
import epChangeIndicationService from 'js/epChangeIndicationService';
import dataMgmtService from 'soa/dataManagementService';
import epIndicationService from 'js/epIndicationService';
import localeService from 'js/localeService';
import eventBus from 'js/eventBus';
import epDeleteService from 'js/epDeleteService';
import epAllocationIndicationService from 'js/epAllocationIndicationService';
import epReloadService from 'js/epReloadService';

const MISMATCHED_ALLOCATION = 'mismatchedAllocation';
const ITEM_REVISION_ID = 'item_revision_id';
const IMPACTED = 'Impacted';
const IMPACTED_CHANGE_PART = 'ImpactedChangePart';
const IMPACTED_CHANGE_PV = 'ImpactedChangePV';
const IMPACT_HANDLED_OBJECTS = 'ImpactHandledObjects';
const AccountabilityPropertyName = 'accountabilityResponse';
const ALLOCATION_INDICATION_RELOAD = 'balancingAllocationIndication';

const occurrencePropertiesToCheckForModification = [ 'bl_sequence_no', 'bl_occ_effectivity', 'bl_formula' ];
const EP_FilterCSPByOwningUsers = appCtxSvc.getCtx( 'preferences' ).EP_FilterCSPByOwningUsers;

/**
 *Load change summary information of given change notice revision item
 * @param {Object} cspContext change summary
 * @param {Object} configData configured data to show in tile
 * @returns {promise} promise
 */
export function loadChangeSummaryData( cspContext, configData ) {
    const epTaskPageContext = appCtxSvc.getCtx( 'epTaskPageContext' );
    propertyPolicySvc.register( {
        types: [ {
            name: epBvrConstants.IMAN_ITEM_BOP_LINE,
            properties: [ {
                name: epBvrConstants.BL_PARENT
            } ]
        } ]
    } );

    const checkType = appCtxSvc.getCtx( 'ep.deployedTemplates.mci0mfgcharacteristics' );
    const scopeTypes = appCtxSvc.getCtx( 'ep.scopeObject.modelType.typeHierarchyArray' );
    const loadedProductObject = appCtxSvc.getCtx( 'ep.loadedProductObject' );
    let addLoadParams = [
        {
            tagName: 'checkType',
            attributeName: 'type',
            attributeValue: epIndicationService.getCheckType( checkType )
        },
        {
            tagName: 'datasetUid',
            attributeName: 'uid',
            attributeValue: JSON.parse( sessionStorage.getItem( epIndicationService.getDatasetTypeInfo( scopeTypes ) ) ).preferenceName
        },
        {
            tagName: epLoadConstants.TARGET_OBJECT,
            attributeName: epLoadConstants.OBJECT_UID,
            attributeValue: epTaskPageContext.loadedObject.uid
        },
        {
            tagName: epLoadConstants.SOURCE_OBJECT,
            attributeName: epLoadConstants.OBJECT_UID,
            attributeValue: loadedProductObject.uid
        }
    ];
    let parentChildTilesMap = {
        impactedBOPNodes: [],
        newlyAddedParts: [],
        isLoadingComplete: true
    };
    const loadTypeInputs = epLoadInputHelper.getLoadTypeInputs( epLoadConstants.EP_CHANGE_SUMMARY, '', [ epBvrConstants.BL_PARENT ], '', addLoadParams );
    return epLoadService.loadObject( loadTypeInputs, false ).then( async( response ) => {
        if ( !getAdditionalPropsMap( response ) ) {
            mfeViewModelUtils.mergeValueInAtomicData( cspContext, parentChildTilesMap );
            return parentChildTilesMap;
        }
        let allEquivalentElementUids = new Set();
        Object.keys( response.relatedObjectsMap ).forEach( uid => {
            if ( uid.includes( getDelimiterKey() ) ) {
                if ( response.relatedObjectsMap[uid]?.additionalPropertiesMap2?.equivalentLines?.length > 0 ) {
                    response.relatedObjectsMap[uid].additionalPropertiesMap2.equivalentLines?.forEach( element => {
                        allEquivalentElementUids.add( element.split( getDelimiterKey() )[0] );
                    } );
                }
            }
        } );
        const loadTypeInput = epLoadInputHelper.getLoadTypeInputs( [ 'getProperties' ], [ ...allEquivalentElementUids ], [ 'bl_parent', 'awb0RevisionOwningUser' ] );
        await epLoadService.loadObject( loadTypeInput, false );

        let result = await getProcessedChangeSummaryResponse( response, configData );
        const impactedNodesDueToPVs = cspContext.impactedNodesDueToPVs ? cspContext.impactedNodesDueToPVs : {};
        let changeSummaryProcessedResponse = getParentChildTilesMap( result.changeSummaries, {}, impactedNodesDueToPVs );
        await dataMgmtService.getProperties( Object.keys( changeSummaryProcessedResponse.impactedNodesDueToParts ), [ epBvrConstants.MFG_ALL_MATERIAL ] );

        //merge result of impacted nodes of part and PV
        const impactedNodesDueToPartsAndPVs = getImpactedNodesDueToPartAndPVs( { ...changeSummaryProcessedResponse } );

        // update operation status
        const revisedBOPNodesUids = response.loadedObjectsMap?.revisedOperation ? response.loadedObjectsMap.revisedOperation.map( op => op.uid ) : [];
        for ( let key in impactedNodesDueToPartsAndPVs ) {
            impactedNodesDueToPartsAndPVs[key].impactStatus = getOperationImpactStatus( impactedNodesDueToPartsAndPVs, key, revisedBOPNodesUids?.includes( key ) );
        }

        //update the count for indication icons
        updateIndicationIconsCount( impactedNodesDueToPartsAndPVs, changeSummaryProcessedResponse.newlyAddedParts );

        parentChildTilesMap = {
            impactedBOPNodes: Object.values( impactedNodesDueToPartsAndPVs ) || [],
            newlyAddedParts: changeSummaryProcessedResponse.newlyAddedParts,
            impactedNodesDueToParts: changeSummaryProcessedResponse.impactedNodesDueToParts,
            isLoadingComplete: true
        };

        //update the filter
        updateScopeUids( cspContext, Object.keys( impactedNodesDueToPartsAndPVs ) );
        mfeViewModelUtils.mergeValueInAtomicData( cspContext, parentChildTilesMap );
    } );
}

/**
 * Get prop map infor from given response
 * @param {Object} response response of loadObjectData3 soa
 * @return {Object} prop map
 */
function getAdditionalPropsMap( response ) {
    return response && response.relatedObjectsMap ? response.relatedObjectsMap : null;
}

/**
 * Get array of change summary information after processing response
 * @param {Object} response  object that to be processed
 * @param {Object} configData configData
 * @param {Boolean} isForPV true for PV related request, false otherwise
 * @returns {Object}  change summary information alng with flag
 **/
async function getProcessedChangeSummaryResponse( response, configData, isForPV = false ) {
    let processedDataMap = {};
    let relatedObjectsMap = getAdditionalPropsMap( response );
    let relatedObjectsMapArr = Object.entries( relatedObjectsMap );
    if ( relatedObjectsMapArr ) {
        let nodeIdsToGetRevision = new Set();
        relatedObjectsMapArr.forEach( change => {
            if ( change[0] ) {
                nodeIdsToGetRevision.add( change[0].split( '##' )[0] );
            }
        } );
        if ( nodeIdsToGetRevision.size > 0 ) { // to load item_revision_id for each tile
            const loadTypeInput = epLoadInputHelper.getLoadTypeInputs( [ 'getProperties' ], [ ...nodeIdsToGetRevision ], [ ITEM_REVISION_ID ] );
            await epLoadService.loadObject( loadTypeInput, false );
        }
        processedDataMap = getProcessedDataMap( relatedObjectsMapArr, configData, isForPV );
    }
    return {
        changeSummaries: Object.values( processedDataMap.changeSummaries ) || [],
        isLoadingComplete: true
    };
}

/**
 * Get process data map for changeSummaries
 * @param {Object} relatedObjectsMapArr change notice revision
 * @param {Object} configData configData
 * @param {Boolean} isForPV true for PV related request, false otherwise
 * @returns {Object}  change summary information
 **/
function getProcessedDataMap( relatedObjectsMapArr, configData, isForPV = false ) {
    let processedDataMap = [];
    relatedObjectsMapArr.forEach( ( cspTileInstance ) => {
        if ( cspTileInstance[1].additionalPropertiesMap2 ) {
            let pvPropertyInfo = [];
            let itemRevOccurenceUid = cspTileInstance[0].split( '##' );
            let itemUid = itemRevOccurenceUid[0];
            let occUid = !isForPV ? itemRevOccurenceUid[2] : 'null';
            let itemRev = cdm.getObject( itemUid );
            let changeInfo = cspTileInstance[1].additionalPropertiesMap2;
            let isPVImpactedDueToPMI = false;
            let isPVImpactedDueToParts = false;
            if ( isForPV ) {
                let currentValue = '';
                let pvImpactDueToParts = changeInfo.partsItemRev ? cdm.getObjects( changeInfo.partsItemRev ) : [];
                isPVImpactedDueToParts = pvImpactDueToParts.length > 0 && pvImpactDueToParts[0] !== null;
                isPVImpactedDueToPMI = changeInfo.isPVImpactedDueToPMI?.[0] === 'true';
                if ( isPVImpactedDueToParts ) {
                    pvImpactDueToParts.map( impactDueToPart => {
                        currentValue = currentValue.length > 0 ? currentValue + ', ' + impactDueToPart.props.object_string.dbValues[0] : impactDueToPart.props.object_string.dbValues[0];
                    } );
                }
                if ( isPVImpactedDueToPMI ) {
                    currentValue = currentValue.length > 0 ? currentValue + ', PMI' : 'PMI';
                }
                let changeIndicationMessages = localeService.getLoadedText( 'changeIndicationMessages' );
                let PVImpactDueToMsg = changeIndicationMessages.dueTo;
                pvPropertyInfo = [
                    {
                        currentUIValue: currentValue,
                        oldUIValue: null,
                        propDisplayName: PVImpactDueToMsg
                    }
                ];
            }
            let parentUid = !isForPV && changeInfo.parentItemRev ? changeInfo.parentItemRev[0] : null;
            let parentItemRev = !isForPV ? cdm.getObject( parentUid ) : null;
            const propertyInfo = changeInfo.properties ? getPropertyInfo( changeInfo ) : isForPV ? pvPropertyInfo : [];
            let changeType = changeInfo?.changeType?.[0] ? changeInfo.changeType[0] : '';
            changeType = isForPV ? epChangeTypeConstants.EP_CHANGE_TYPE_PV_IMPACTED_STATUS : changeType;
            let key = itemUid + '#' + occUid;
            let changeSummaryInfo = processedDataMap[key];
            let equivalentElementIds = cspTileInstance[1].additionalPropertiesMap2?.equivalentLines;
            if ( !changeSummaryInfo || changeSummaryInfo.changeType && changeSummaryInfo.changeType.intType !== changeType ) {
                if ( !changeSummaryInfo ) {
                    changeSummaryInfo = tileInstance.createTile( itemRev, parentItemRev, occUid );
                }
                if ( changeSummaryInfo ) {
                    processedDataMap[key] = changeSummaryInfo;
                } else {
                    return true;
                }
                if ( equivalentElementIds && equivalentElementIds.length > 0 ) {
                    if ( changeSummaryInfo.equivalentLines ) {
                        equivalentElementIds.forEach( line => changeSummaryInfo.equivalentLines.add( line ) );
                    } else {
                        changeSummaryInfo.equivalentLines = new Set( [ ...equivalentElementIds ] );
                    }
                }
                let changedType = changeSummaryInfo.changeType;
                let changeProperty = changeSummaryInfo.changeProperty;
                if ( !changeProperty ) {
                    changeProperty = {};
                    changeSummaryInfo.changeProperty = changeProperty;
                    changeProperty.showProperty = Boolean( propertyInfo.length > 0 );
                    changeSummaryInfo.configData = configData;
                }
                if ( changeType === epChangeTypeConstants.EP_CHANGE_TYPE_OCCURENCE_UPDATED ) {
                    if ( changeSummaryInfo.changeType?.intType === changeType ) {
                        changeProperty.occProperty = propertyInfo || null;
                    }

                    if ( !changedType ) {
                        changedType = epLoadChangeSummaryService.getChangedType( configData, changeType );
                        changeSummaryInfo.changeType = changedType;
                    }
                }
                if ( changeProperty.showProperty ) {
                    if ( changeProperty.propertyInfo ) {
                        changeProperty.propertyInfo = [ ...changeProperty.propertyInfo, ...propertyInfo ];
                    } else {
                        changeProperty.propertyInfo = propertyInfo;
                    }
                }
                changedType = changeType !== epChangeTypeConstants.EP_CHANGE_TYPE_PV_IMPACTED_STATUS ?
                    epLoadChangeSummaryService.getChangedType( configData, changeType ) : { type: changeType, showType: true };
                changeSummaryInfo.changeType = changedType;
            }
            changeSummaryInfo.parentBomLineIds = changeInfo.parentBomLineIds ? changeInfo.parentBomLineIds : [];
            if ( isForPV ) {
                changeSummaryInfo.isPVImpactedDueToPMI = isPVImpactedDueToPMI;
                changeSummaryInfo.isPVImpactedDueToParts = isPVImpactedDueToParts;
            }
        }
    } );
    return {
        changeSummaries: processedDataMap
    };
}

/**
 * Get array of change summary information grouped by operations
 * @param {Array} result array that to be processed
 * @returns {Array}  change summary information
 **/
function getParentChildTilesMap( result, impactedNodesDueToParts, impactedNodesDueToPVs, isForPV = false ) {
    let epTaskPageContext = appCtxSvc.getCtx( 'epTaskPageContext' );

    let parentChildTilesMap = {};
    const newlyAddedParts = [];
    let missingInSourceParts = [];
    const impactHandledObjects = epObjectPropertyCacheService.getProperty( epTaskPageContext.loadedObject.uid, IMPACT_HANDLED_OBJECTS );
    const impactHandledObjectsUids = impactHandledObjects ? impactHandledObjects.map( obj => obj.uid ) : [];
    _.forEach( result, function( item ) {
        const isImpactedHandled = impactHandledObjectsUids.includes( item.vmo.uid );
        item.showIndication = !isImpactedHandled;
        item.isHandle = isImpactedHandled;
        if ( isImpactedHandled ) {
            if ( item.vmo.type === epBvrConstants.SNAPSHOT_OBJECT_TYPE ) {
                item.changeType.type = epChangeTypeConstants.EP_CHANGE_TYPE_PV_IMPACT_HANDLED_STATUS;
            } else {
                item.changeType.type = epChangeTypeConstants.EP_CHANGE_TYPE_IMPACT_HANDLED_STATUS;
            }
        }

        if ( item.changeType.intType === epChangeTypeConstants.EP_CHANGE_TYPE_ADDED ) {
            if ( item.parentBomLineIds && item.parentBomLineIds.length > 0 ) {
                item.sectionObject = cdm.getObject( item.parentBomLineIds[0] );
            }
            item.subTilesInfo = getSubTilesInfo( item );
            if ( item.parentBomLineIds && item.parentBomLineIds.length > 0 ) {
                item.changeType.type = isImpactedHandled ? epChangeTypeConstants.EP_CHANGE_TYPE_ASSIGNED_AND_IMPACT_HANDLED_STATUS : epChangeTypeConstants.EP_CHANGE_TYPE_ADDED_AND_ASSIGNED_STATUS;
                item.showIndication = item.changeType.type === epChangeTypeConstants.EP_CHANGE_TYPE_ADDED_AND_ASSIGNED_STATUS;
            } else {
                item.changeType.type = isImpactedHandled ? epChangeTypeConstants.EP_CHANGE_TYPE_ADDED_AND_IMPACT_HANDLED_STATUS : item.changeType.type;
            }
        }
        if ( item.changeType.type === epChangeTypeConstants.EP_CHANGE_TYPE_REMOVED_STATUS ) {
            missingInSourceParts.push( item.vmo.uid );
        }
        item.impactStatus = getTileImpactStatus( item.changeType.type );
        if ( item.changeType.intType === epChangeTypeConstants.EP_CHANGE_TYPE_ADDED ) {
            newlyAddedParts.push( item );
        }
        if ( item.parentBomLineIds.length > 0 ) {
            const parentBomLineIds = [ ...new Set( item.parentBomLineIds ) ];
            _.forEach( parentBomLineIds, function( parentBomLineId ) {
                let OperationData = parentChildTilesMap[parentBomLineId] ? parentChildTilesMap[parentBomLineId] : {};
                OperationData.CSPTileObjects = parentChildTilesMap[parentBomLineId] && parentChildTilesMap[parentBomLineId].CSPTileObjects ? parentChildTilesMap[parentBomLineId].CSPTileObjects : [];
                OperationData.CSPTileTypes = parentChildTilesMap[parentBomLineId] && parentChildTilesMap[parentBomLineId].CSPTileTypes ? parentChildTilesMap[parentBomLineId].CSPTileTypes : [];

                let tile = null;
                tile = { ...item };

                tile.sectionObject = cdm.getObject( parentBomLineId );
                tile.subTilesInfo = getSubTilesInfo( tile );

                if ( !parentChildTilesMap[parentBomLineId] && OperationData.CSPTileObjects.length === 0 ) {
                    OperationData.CSPTileObjects = [ tile ];
                    OperationData.parentObject = tile.sectionObject;
                    OperationData.parentBomLineId = parentBomLineId;
                    OperationData.isVisible = true;
                    OperationData.CSPTileTypes.push( tile.vmo.uid + '#' + tile.changeType.intType );
                } else {
                    // if newly added part if configured out we need to show only MIS tile in the 'Changes' section and newly added tile in the 'New additions' section.
                    if ( tile.changeType.intType === '1' && OperationData.CSPTileTypes.includes( tile.vmo.uid + '#' + epChangeTypeConstants.EP_CHANGE_TYPE_ADDED ) ) {
                        // If operation already has 'newly added' tile for same part, remove it
                        const index = OperationData.CSPTileTypes.findIndex( tileType => tileType === tile.vmo.uid + '#' + epChangeTypeConstants.EP_CHANGE_TYPE_ADDED );
                        if ( index > -1 ) {
                            OperationData.CSPTileObjects.splice( index, 1 );
                        }
                    }
                    if ( tile.changeType.intType === '0' ) {
                        // if operation does not have 'MIS' tile, then push 'newly added' tile
                        if ( !OperationData.CSPTileTypes.includes( tile.vmo.uid + '#' + epChangeTypeConstants.EP_CHANGE_TYPE_REMOVED ) ) {
                            OperationData.CSPTileObjects.push( tile );
                            OperationData.CSPTileTypes.push( tile.vmo.uid + '#' + tile.changeType.intType );
                        }
                    } else {
                        OperationData.CSPTileObjects.push( tile );
                        OperationData.CSPTileTypes.push( tile.vmo.uid + '#' + tile.changeType.intType );
                    }
                }
                parentChildTilesMap[parentBomLineId] = OperationData;
            } );
        }
    } );

    return {
        newlyAddedParts: newlyAddedParts,
        missingInSourceParts: missingInSourceParts,
        impactedNodesDueToParts: isForPV ? _.cloneDeep( impactedNodesDueToParts ) : _.cloneDeep( parentChildTilesMap ),
        impactedNodesDueToPVs: !isForPV ? _.cloneDeep( impactedNodesDueToPVs ) : _.cloneDeep( parentChildTilesMap )
    };
}
/**
 * Set filter and tiles data for CSP
 * @param {Object} cspContext change summary context
 * @param {Array} impactedNodesUids Array of impacted nodes uids
 */
function updateScopeUids( cspContext, impactedNodesUids ) {
    const propToFilterCSP = EP_FilterCSPByOwningUsers && EP_FilterCSPByOwningUsers.length && EP_FilterCSPByOwningUsers.includes( 'BOM-BOP' ) ? 'awb0RevisionOwningUser' : 'bl_parent';
    let epTaskPageContext = appCtxSvc.getCtx( 'epTaskPageContext' );
    let processContextUid = epTaskPageContext.loadedObject.uid;
    let nodesToShowInCSPFilter = new Set();
    let impactedNodeObjects = cdm.getObjects( impactedNodesUids );
    impactedNodeObjects && impactedNodeObjects.forEach( ( nodeObject ) => {
        let nodeToShowInCSPFilter = '';
        if ( nodeObject.uid === processContextUid ) {
            nodeToShowInCSPFilter = nodeObject.uid;
        } else {
            nodeToShowInCSPFilter = nodeObject.props[ propToFilterCSP ].dbValues[0];
        }
        const eligibleTypes = [ epBvrConstants.MFG_BVR_OPERATION, epBvrConstants.MFG_BVR_PROCESS, epBvrConstants.MFG_PROCESS_AREA ];
        const isEligibleForScopeInCSP = nodeToShowInCSPFilter && mfeTypeUtils.isOfTypes( nodeObject, eligibleTypes );
        if ( isEligibleForScopeInCSP ) {
            nodesToShowInCSPFilter.add( nodeToShowInCSPFilter );
        }
    } );
    mfeViewModelUtils.mergeValueInAtomicData( cspContext, { nodesToShowInCSPFilter } );
}

/**
 * Get Property info which are changed
 * @param {Object} changeInfo occurrence level properties info
 * @returns {Object} object of property changed
 */
function getPropertyInfo( changeInfo ) {
    let propertyInfo = [];
    let properties = changeInfo.properties;
    properties.forEach( ( modifiedProperty ) => {
        let propertyChangeInfo = changeInfo[modifiedProperty][0].split( '##' );
        let propertyInfoObj = {
            currentUIValue: propertyChangeInfo[1],
            oldUIValue: propertyChangeInfo[2],
            propDisplayName: modifiedProperty,
            propInternalNamepropInternalName: propertyChangeInfo[0]
        };
        propertyInfo.push( propertyInfoObj );
    } );
    return propertyInfo;
}

/**
 * Get subtile for change summary
 * @param {Object} changeSummary change summarie
 * @returns {Array} Array of related change summaries
 */
function getSubTilesInfo( changeSummary ) {
    let changeRecord = [];
    const changeTypesForMISAndPV = [
        epChangeTypeConstants.EP_CHANGE_TYPE_REMOVED_STATUS,
        epChangeTypeConstants.EP_CHANGE_TYPE_PV_IMPACTED_STATUS,
        epChangeTypeConstants.EP_CHANGE_TYPE_PV_IMPACT_HANDLED_STATUS
    ];
    const changeType = changeSummary.changeType.type ? changeSummary.changeType.type : changeSummary.changeType;
    if ( changeTypesForMISAndPV.includes( changeType ) ) {
        changeRecord.push( { bomLineId: changeSummary.vmo.uid, compareStatus: changeSummary.changeType.intType } );
    } else {
        changeSummary.equivalentLines?.forEach( element => {
            const bomLineId = element.split( getDelimiterKey() )[0];
            const compareStatus = element.split( getDelimiterKey() )[1];
            changeRecord.push( { bomLineId, compareStatus } );
        } );
    }

    const isHandle = changeSummary.isHandle;
    let subTilesInfo = null;
    if ( changeRecord && changeRecord.length > 0 ) {
        let subTileContext = 'epTileContext';
        subTilesInfo = tileInstance.createSubTiles( subTileContext );

        _.forEach( changeRecord, function( equivalentElement ) {
            const { bomLineId, compareStatus } = equivalentElement;
            let breadCrumb = [];

            if ( changeTypesForMISAndPV.includes( changeType ) ) {
                updateBreadCrumbInfo( breadCrumb, bomLineId, 2, changeSummary.sectionObject );
            } else {
                updateBreadCrumbInfo( breadCrumb, bomLineId, 2 );
            }

            let info = tileInstance.createSubTile( bomLineId, compareStatus, breadCrumb, changeType, subTileContext );
            info.isHandle = isHandle;
            info.operationNode = changeSummary.sectionObject?.uid;
            info.bomLineId = bomLineId;

            if ( changeType === epChangeTypeConstants.EP_CHANGE_TYPE_REMOVED_STATUS ) {
                subTilesInfo.hasMultipleIssue = true;
            }
            subTilesInfo.contextInfo.push( info );
            let loadedObj = cdm.getObject( bomLineId );
            if ( loadedObj && changeRecord.status ) {
                info.displayName = loadedObj.props.object_string.uiValues[0];
            }
        } );
    }
    tileInstance.updateSubTilesDisableStatus( subTilesInfo );
    return subTilesInfo;
}

/**
 * Update Breadcrumb in subtile
 * @param {Array} breadCrumbs breadcrumb array
 * @param {string} uid change summary
 * @param {number} level level for breadcrumb
 * @param {object} parentObject parent object of current part
 */
function updateBreadCrumbInfo( breadCrumbs, uid, level, parentObject = null ) {
    let loadedObj = cdm.getObject( uid );
    if ( loadedObj && loadedObj.props?.object_string ) {
        breadCrumbs.push( {
            uid: uid,
            displayName: loadedObj.props?.object_string?.uiValues[0],
            showArrow: true
        } );
        let parentObj = parentObject ? parentObject.uid : loadedObj.props?.bl_parent?.dbValues[0];
        if ( parentObj && breadCrumbs.length <= level ) {
            updateBreadCrumbInfo( breadCrumbs, parentObj, level );
        } else {
            //remove first element from breadcrumbs
            _.remove( breadCrumbs, function( obj, idx ) {
                return idx === 0;
            } );
            _.reverse( breadCrumbs );
            // set showArrow false of last element of breadCrumb
            let crumb = breadCrumbs.length > 0 ? breadCrumbs[breadCrumbs.length - 1] : null;
            if ( crumb ) {
                crumb.showArrow = false;
            }
        }
    }
}


/**
 * This method loads visible nodes in CSP filter list
 * @param {Object} filterScopeList view Model object
 * @param {Object} cspContext change summary context
 */
export function loadScopeList( filterScopeList, cspContext ) {
    const childImpactedObjects = [ ...cspContext.nodesToShowInCSPFilter ];

    if ( childImpactedObjects && childImpactedObjects.length > 0 ) {
        let scopeObjects = cdm.getObjects( childImpactedObjects );
        let listObjects = listBoxService.createListModelObjects( scopeObjects, 'props.object_string' );
        filterScopeList.uiValue = '';
        filterScopeList.uiValues = [];
        filterScopeList.dbValue = [];
        filterScopeList.displayValues = [];
        let value = [];
        listObjects.forEach( ( element ) => {
            if ( filterScopeList.uiValue === '' ) {
                filterScopeList.uiValue += element.propDisplayValue;
            } else {
                filterScopeList.uiValue += ', ' + element.propDisplayValue;
            }
            filterScopeList.dbValue.push( element.propInternalValue );
            filterScopeList.uiValues.push( element.propDisplayValue );
            filterScopeList.displayValues.push( element.propDisplayValue );
            value.push( element.propInternalValue );
        } );
        filterScopeList.value = value;
        return listObjects;
    }
}

/**
 * This method filters CSP data with selected nodes in filter
 * @param {Object} filterScopeList available filter node list
 * @param {Object} cspContext cspContext
 */
export function updateFilterInCSP( filterScopeList, cspContext, structTypesToFilterCSPByOwningUsers ) {
    const propToFilterCSP = EP_FilterCSPByOwningUsers && EP_FilterCSPByOwningUsers.length && EP_FilterCSPByOwningUsers.includes( structTypesToFilterCSPByOwningUsers ) ? 'awb0RevisionOwningUser' : 'bl_parent';
    let noImpactForSelectedFilter = true;
    let impactedBOPNodes = [ ...cspContext.impactedBOPNodes ];
    let impactedNodesCount = 0;
    let newlyAddedPartsCount = 0;
    for ( const node of impactedBOPNodes ) {
        node.isVisible = filterScopeList.dbValue.map( obj => obj.uid ).includes( node.parentObject.props[ propToFilterCSP ].dbValues[0] );
        if ( node.isVisible ) {
            noImpactForSelectedFilter = false;
        }
        node.isVisible && node.CSPTileObjects.forEach( ( tile ) => {
            !tile.isHandle && ++impactedNodesCount;
        } );
    }
    cspContext.newlyAddedParts && cspContext.newlyAddedParts.forEach( item => {
        item.parentBomLineIds && item.parentBomLineIds.length === 0 && ++newlyAddedPartsCount;
    } );
    mfeViewModelUtils.mergeValueInAtomicData( cspContext, { impactedBOPNodes, noImpactForSelectedFilter } );
    const epTaskPageContext = appCtxSvc.getCtx( 'epTaskPageContext' );
    epObjectPropertyCacheService.setProperty( epTaskPageContext.loadedObject.uid, 'impactedAndNewlyAssignedNodesInCSP', { impactedNodesCount: impactedNodesCount, newlyAddedPartsCount: newlyAddedPartsCount } );
}

/**
 * Get status of the impacted/impact handled object
 * @param {string} TileChangeType change type
 * @returns {string} status Tile impact status
 */
function getTileImpactStatus( TileChangeType ) {
    switch ( TileChangeType ) {
        case epChangeTypeConstants.EP_CHANGE_TYPE_IMPACT_HANDLED_STATUS:
        case epChangeTypeConstants.EP_CHANGE_TYPE_PV_IMPACT_HANDLED_STATUS:
        case epChangeTypeConstants.EP_CHANGE_TYPE_ASSIGNED_AND_IMPACT_HANDLED_STATUS:
        case epChangeTypeConstants.EP_CHANGE_TYPE_ADDED_AND_IMPACT_HANDLED_STATUS:
            return epChangeTypeConstants.EP_IMPACT_HANDLED_TEXT;
        case 'EP_CHANGE_TYPE_UPDATED':
        case 'EP_CHANGE_TYPE_REPLACED':
        case 'EP_CHANGE_TYPE_OCCURENCE_UPDATED':
        case epChangeTypeConstants.EP_CHANGE_TYPE_ADDED_AND_ASSIGNED_STATUS:
        case epChangeTypeConstants.EP_CHANGE_TYPE_PV_IMPACTED_STATUS:
            return epChangeTypeConstants.EP_IMPACTED_TEXT;
        case epChangeTypeConstants.EP_CHANGE_TYPE_REMOVED_STATUS:
            return epChangeTypeConstants.EP_MISSING_IN_SRC_TEXT;
    }
}

/**
 * Get status of the impacted/impact handled object
 * @param {Object} parentChildTilesMap Object containing Operation and associated tiles map
 * @param {string} key Operation Uid for which status need to be updated
 * @param {Boolean} isBOPNodeRevised  Is parentChildTilesMap[key] node line revised or not
 * @returns {string} status Operation impact status
 */
function getOperationImpactStatus( parentChildTilesMap, key, isBOPNodeRevised = false ) {
    const impactStatuses = new Set();
    parentChildTilesMap[key].parentObject = cdm.getObject( key );
    impactStatuses.add( epObjectPropertyCacheService.getProperty( key, IMPACTED_CHANGE_PV ) );
    parentChildTilesMap[key].parentObject && parentChildTilesMap[key].parentObject.props.Mfg0all_material && parentChildTilesMap[key].parentObject.props.Mfg0all_material.dbValues.forEach( partUid => {
        impactStatuses.add( epObjectPropertyCacheService.getProperty( partUid, IMPACTED_CHANGE_PART ) );
    } );
    const MISNodes = parentChildTilesMap[key].CSPTileObjects && parentChildTilesMap[key].CSPTileObjects.filter( tile => {
        return tile.changeType.type === 'EP_CHANGE_TYPE_REMOVED';
    } );
    if ( impactStatuses.has( IMPACTED ) && MISNodes.length !== parentChildTilesMap[key].CSPTileObjects.length ) {
        return isBOPNodeRevised ? epChangeTypeConstants.EP_REVISED_AND_IMPACTED_TEXT : IMPACTED;
    }
    if ( MISNodes && MISNodes.length > 0 ) {
        return isBOPNodeRevised ? epChangeTypeConstants.EP_REVISED_AND_MIS_TEXT : '';
    }
    return isBOPNodeRevised ? epChangeTypeConstants.EP_REVISED_AND_IMPACT_HANDLED_TEXT : epChangeTypeConstants.EP_IMPACT_HANDLED_TEXT;
}

/**
 * This method clears impact for the single part using Change Summary Panel.
 * @param {Object} context change summary
 * @returns {promise} : promise
 */
export function epPartsClearImpactIndicationForSingleSubtile( context ) {
    const subTile = context.subTilesInfo.contextInfo[0];
    const impactedUids = [ subTile.bomLineId ];
    const sectionNodeUid = subTile.operationNode;
    const impactedObjects = [ cdm.getObject( subTile.bomLineId ) ];
    const saveInputWriter = saveInputWriterService.get();
    const impactClearedFor = context.vmo.type === epBvrConstants.SNAPSHOT_OBJECT_TYPE ? [ 'PV' ] : [ 'part' ];

    saveInputWriter.clearImpactIndications( sectionNodeUid, impactedUids );

    return epSaveService.saveChanges( saveInputWriter, false, impactedObjects ).then( async() => {
        mfeViewModelUtils.mergeValueInAtomicData( context.cspContext, { showConfirmationCSPRefresh: false, impactUpdatedFor: impactClearedFor } );
        await epChangeIndicationService.updateChangeIndicationObjectPropertyCache( sectionNodeUid, impactClearedFor );
    } );
}

/**
 * This method clears impact for all parts from respective operation using Change Summary Panel.
 * @param {Object} CSPSectionObject : CSP Section Object
 * @returns {promise} : promise
 */
export function epPartsClearImpactIndicationForAllSubtiles( CSPSectionObject ) {
    let tileParetBOMLineId = CSPSectionObject.parentObject.uid;
    const impactedObjects = CSPSectionObject.CSPTileObjects.map( function( cspTile ) {
        return cspTile.vmo;
    } );
    const impactedObjectUids = impactedObjects.map( impactedObject => impactedObject.uid );
    const impactClearedFor = impactedObjects.map( impactedObject => impactedObject.type === epBvrConstants.SNAPSHOT_OBJECT_TYPE ? 'PV' : 'part' );
    const saveInputWriter = saveInputWriterService.get();
    saveInputWriter.clearImpactIndications( tileParetBOMLineId, impactedObjectUids );
    return epSaveService.saveChanges( saveInputWriter, false, impactedObjects ).then( async() => {
        mfeViewModelUtils.mergeValueInAtomicData( CSPSectionObject.cspContext, { showConfirmationCSPRefresh: false, impactUpdatedFor: impactClearedFor } );
        await epChangeIndicationService.updateChangeIndicationObjectPropertyCache( tileParetBOMLineId, impactClearedFor );
    } );
}

/**
 * This method removes missing in source the parts from operation using Change Summary Panel.
 * @param {Object} actionType Remove / Add
 * @param { string } contextData change summary
 * @param {Object} entryName entry name
 * @param { string } relationType relation type
 * @returns {promise} : promise
 */
export async function epUnassignPartsFromOperationUsingCSP( actionType, contextData, entryName, relationType ) {
    const sectionObject = cdm.getObject( contextData.sectionObject.uid );
    const partToRemoveItemRev = contextData.subTilesInfo.contextInfo[0]?.uid;
    let partToRemoveBOMLineId = '';
    sectionObject.props.Mfg0all_material.dbValues.forEach( partUid => {
        let part = cdm.getObject( partUid );
        if ( part.props.bl_revision.dbValues[0] === partToRemoveItemRev ) { partToRemoveBOMLineId = part.uid; }
    } );
    if ( partToRemoveBOMLineId && sectionObject?.uid ) {
        const relatedObject = [ sectionObject, cdm.getObject( partToRemoveBOMLineId ) ];
        const saveInputWriter = saveInputWriterService.get();
        saveInputWriter.addRemoveOrAddObjects( actionType, [ sectionObject.uid ], [ partToRemoveBOMLineId ], entryName, relationType );

        //when the last MIS part is unassigned we need to manually publish the event cosidering PMI's
        let missingInSrcParts = [];
        const contextObjectUid = appCtxSvc.getCtx( 'epTaskPageContext' ).loadedObject.uid;
        let accountabilityCachedResponse = epObjectPropertyCacheService.getProperty( contextObjectUid, AccountabilityPropertyName );
        const impactedAndNewlyAssignedNodesInCSP = epObjectPropertyCacheService.getProperty( contextObjectUid, 'impactedAndNewlyAssignedNodesInCSP' );
        const impactedNodesCount = impactedAndNewlyAssignedNodesInCSP?.impactedNodesCount ? impactedAndNewlyAssignedNodesInCSP.impactedNodesCount : 0;
        missingInSrcParts = accountabilityCachedResponse.missingInSrc;
        const missingInSrcCount = accountabilityCachedResponse?.missingInSrc ? accountabilityCachedResponse.missingInSrc.length : 0;
        const isImpactedDueToPMI = epObjectPropertyCacheService.getProperty( contextObjectUid, 'ImpactedChangePMI' );
        if ( impactedNodesCount + missingInSrcCount === 1 && missingInSrcParts[0].uid === partToRemoveBOMLineId && isImpactedDueToPMI === '' ) {
            eventBus.publish( 'epObjectPropertyCache.ChangeImpactedIndicationUpdated' );
        }

        return epSaveService.saveChanges( saveInputWriter, true, relatedObject );
    }
}

/**
 * This method restores impact data for selected.
 * @param { ObjectArray } impactHandledTileObjects : Impacted Objects
 * @returns {promise} promise
 */
export function restoreImpactIndication( impactHandledTileObjects ) {
    const epTaskPageContext = appCtxSvc.getCtx( 'epTaskPageContext' );
    let impactHandledObjects = [];
    if ( impactHandledTileObjects.CSPTileObjects ) {
        impactHandledObjects = impactHandledTileObjects.CSPTileObjects.map( ele => ele.vmo );
    } else {
        impactHandledObjects = [ impactHandledTileObjects.vmo ];
    }
    const impactHandledUids = impactHandledObjects.map( ele => ele.uid );
    const impactHandledObjectTypes = [ ...new Set( impactHandledObjects.map( ele => ele.type ) ) ];
    const impactClearedFor = impactHandledObjects.map( impactedObject => impactedObject.type === epBvrConstants.SNAPSHOT_OBJECT_TYPE ? 'PV' : 'part' );
    const saveInputWriter = saveInputWriterService.get();
    saveInputWriter.restoreImpactIndications( impactHandledUids );
    return epSaveService.saveChanges( saveInputWriter, false, impactHandledObjects ).then( () => {
        // Remove the selected Item Revision from cache so that Impacts Handled tab shows updated list
        const objectsToRestoreImpact = cdm.getObjects( impactHandledUids );
        epObjectPropertyCacheService.removeProperty( epTaskPageContext.loadedObject.uid, IMPACT_HANDLED_OBJECTS, objectsToRestoreImpact );
        mfeViewModelUtils.mergeValueInAtomicData( impactHandledTileObjects.cspContext, { showConfirmationCSPRefresh: false, impactUpdatedFor: impactClearedFor } );

        // If impacted objects contains both PVs and Parts, we need to call loadObject for both else call relevant loader
        if ( impactHandledObjectTypes.length > 1 ) {
            return epChangeIndicationService.loadChangeIndication().then( () => {
                return epChangeIndicationService.loadProductViewChangeIndication();
            } );
        }
        if ( impactHandledObjectTypes[0] === 'SnapShotViewData' ) {
            return epChangeIndicationService.loadProductViewChangeIndication();
        }
        return epChangeIndicationService.loadChangeIndication();
    } );
}

/**
 * Load change summary information
 * @param {Object} cspContext CSP context
 * @param {Object} configData configured data to show in tile
 * @returns {promise} promise
 */
async function getAccountabilityMissmatchForProductBopPlantBop( cspContext, configData, structTypesToFilterCSPByOwningUsers ) {
    const epTaskPageContext = appCtxSvc.getCtx( 'epTaskPageContext' );
    const response = epObjectPropertyCacheService.getProperty( epTaskPageContext.loadedObject.uid, 'accountabilityMismatchResponse' );
    if ( response ) {
        const ignoredOperations = response.loadedObjectsMap?.ImpactHandledOperations?.map( operation => operation.uid );
        const targetParentUids = new Set(); // targetParentUids to show in filter
        const parentChildTilesMap = {};
        const missingInTargetOperations = {
            CSPTileObjects: []
        };
        const addedOperationsTiles = {
            CSPTileObjects: []
        };
        const filteredMissingInTargetOperations = {
            CSPTileObjects: []
        };
        const missingInSourceOperations = {
            CSPTileObjects: []
        };
        const allTargetNodeUIDs = loadParentForAllTargetNodes( response.relatedObjectsMap );
        const propToFilterCSP = EP_FilterCSPByOwningUsers && EP_FilterCSPByOwningUsers.length && EP_FilterCSPByOwningUsers.includes( structTypesToFilterCSPByOwningUsers ) ? 'awb0RevisionOwningUser' : 'bl_parent';
        let misMatchCountDetails = { ...cspContext.misMatchCountDetails };
        if ( allTargetNodeUIDs.size > 0 ) { // to load bl_parent for all targets
            const loadTypeInput = epLoadInputHelper.getLoadTypeInputs( [ 'getProperties' ], [ ...allTargetNodeUIDs ], [ 'bl_parent', 'awb0RevisionOwningUser' ] );
            await epLoadService.loadObject( loadTypeInput, false );
            allTargetNodeUIDs.forEach( key => targetParentUids.add( cdm.getObject( key )?.props[ propToFilterCSP ].dbValues[0] ) );
            await dataMgmtService.loadObjects( [ ...targetParentUids ] );
        }

        const plantBopOperationsForPart = getPlantBopOperationsForPartOrResource( response );
        let relatedObjectsMap = { ...plantBopOperationsForPart, ...response.relatedObjectsMap };

        Object.keys( relatedObjectsMap ).forEach( uid => {
            let sourceNode = uid.split( '##' )[0];
            const sourceObject = cdm.getObject( sourceNode );
            if ( sourceObject ) {
                let changeSummaryDetails = relatedObjectsMap[uid].additionalPropertiesMap2;
                if ( changeSummaryDetails ) {
                    let changedProperties = changeSummaryDetails?.changedProperties;
                    let targetBomLineIds = changeSummaryDetails?.targetBomLineIds;
                    let status = changeSummaryDetails.status;
                    if ( !uid.includes( '##' ) && status && status[0] === '4' && sourceObject && sourceObject.modelType?.typeHierarchyArray?.includes( epBvrConstants.MFG_BVR_OPERATION ) ) {
                        createTilesForAddedOperations( sourceNode, missingInTargetOperations, configData, misMatchCountDetails );
                        addedOperationsTiles.CSPTileObjects = missingInTargetOperations.CSPTileObjects.slice( 0, 100 );
                    }
                    const additionalProperties = {
                        sourceObject,
                        sourceNode,
                        serviceData: response.ServiceData,
                        configData
                    };
                    if ( changeSummaryDetails && changedProperties?.length > 0 && targetBomLineIds.length > 0 ) {
                        createTilesForChangeProperties( additionalProperties, targetBomLineIds, misMatchCountDetails,
                            parentChildTilesMap, ignoredOperations, changeSummaryDetails, missingInSourceOperations );
                    }
                    if ( status && status[0] === '7' && sourceObject && sourceObject.modelType?.typeHierarchyArray?.includes( epBvrConstants.MFG_BVR_OPERATION ) ) {
                        let operation = cdm.getObject( sourceNode );
                        let parentOfOp = operation.props?.bl_parent?.dbValues[0];
                        let tileInfo = {
                            item: operation,
                            parentItem: parentOfOp,
                            occId: sourceNode,
                            configData,
                            targetUid: null,
                            sourceNode,
                            plantBopOperation: sourceNode,
                            changePropertyName: 'object_string',
                            status: [ '7' ]
                        };

                        let tile = generateTileForProductBopCompareChanges( epBvrConstants.MFG_BVR_OPERATION, tileInfo );
                        misMatchCountDetails.missingInSrc++;
                        missingInSourceOperations.CSPTileObjects.push( tile );
                    }
                    createTilesForPredecessorMismatch( additionalProperties, targetBomLineIds, misMatchCountDetails, parentChildTilesMap, ignoredOperations, changeSummaryDetails, relatedObjectsMap );
                    createTilesForActivityMismatch( additionalProperties, targetBomLineIds, misMatchCountDetails, parentChildTilesMap, ignoredOperations, changeSummaryDetails, relatedObjectsMap );
                    createTilesForAttachmentMismatch( additionalProperties, targetBomLineIds, misMatchCountDetails, parentChildTilesMap, ignoredOperations, changeSummaryDetails, relatedObjectsMap );
                    createTilesForVariantsRollupMismatch( additionalProperties, targetBomLineIds, misMatchCountDetails, parentChildTilesMap, ignoredOperations, changeSummaryDetails, relatedObjectsMap );
                    if ( changeSummaryDetails.changedAssignmentUids ) {
                        createTilesForConsumedPartsBasedOnOccuranceType( uid, sourceNode, changeSummaryDetails, parentChildTilesMap, ignoredOperations, misMatchCountDetails, configData );
                    }

                    if ( status && status[0] === '7' && sourceObject ) {
                        let assignment;
                        if ( sourceObject.modelType?.typeHierarchyArray?.includes( epBvrConstants.MFG_BVR_PART ) ) {
                            assignment = epBvrConstants.MFG_BVR_PART;
                        }
                        if ( sourceObject.modelType?.typeHierarchyArray?.includes( epBvrConstants.MFG_BVR_RESOURCE ) ) {
                            assignment = epBvrConstants.MFG_BVR_RESOURCE;
                        }
                        if ( assignment ) {
                            createTilesForMissingInTargetAssignments( uid, sourceObject, changeSummaryDetails, parentChildTilesMap, ignoredOperations, misMatchCountDetails, configData, assignment );
                        }
                    }
                }
            }
        } );

        const contextObject = {
            missingInTargetOperations,
            addedOperationsTiles,
            filteredMissingInTargetOperations,
            missingInSourceOperations,
            nodesToShowInCSPFilter: targetParentUids,
            impactedBOPNodes: Object.values( parentChildTilesMap ) || [],
            isProductBopCompareLoadingComplete: true,
            misMatchCountDetails,
            pageIndexForMissingInTargetOperations : 1
        };
        mfeViewModelUtils.mergeValueInAtomicData( cspContext, contextObject );
        updateMismatchCountIntoChips( misMatchCountDetails );
    } else {
        // If no cache is found that means there was error in the load call. We need to set isProductBopCompareLoadingComplete.
        const contextObject = {
            isProductBopCompareLoadingComplete: true
        };
        mfeViewModelUtils.mergeValueInAtomicData( cspContext, contextObject );
    }
}

/**
 * Reload AccountabilityCheckMismatch
 * @returns {promise} promise
 */
function reloadAccountabilityCheckMismatch() {
    const epTaskPageContext = appCtxSvc.getCtx( 'epTaskPageContext' );
    const scopeTypes = appCtxSvc.getCtx( 'ep.scopeObject' )?.modelType?.typeHierarchyArray;
    const datasetvalue = JSON.parse( sessionStorage.getItem( epIndicationService.getDatasetTypeInfo( scopeTypes, 'ProductBOP-PlantBOP' ) ) )?.preferenceName;

    let addLoadParams = [
        {
            tagName: 'checkType',
            attributeName: 'type',
            attributeValue: [ epLoadConstants.PRODUCTBOP_PLANTBOP ]
        },
        {
            tagName: 'datasetUid',
            attributeName: 'uid',
            attributeValue: [ datasetvalue ]
        },
        {
            tagName: 'targetObject',
            attributeName: 'objectUid',
            attributeValue: appCtxSvc.getCtx( 'epPageContext.processStructure' ).uid
        },
        {
            tagName: 'currentScope',
            attributeName: 'objectUid',
            attributeValue: appCtxSvc.getCtx( 'epTaskPageContext.loadedObject' ).uid
        },
        {
            tagName: 'sourceObject',
            attributeName: 'objectUid',
            attributeValue: epTaskPageContext.functionalPlan.uid
        },
        {
            tagName: 'cacheCompareFlag',
            attributeName: 'doFreshCompare',
            attributeValue: [ 'true' ]
        }
    ];
    const loadTypeInputs = epLoadInputHelper.getLoadTypeInputs( epLoadConstants.ACCOUNTABILITY_MISMATCH, '', '', '', addLoadParams );
    return epLoadService.loadObject( loadTypeInputs, false ).then( async response => {
        epObjectPropertyCacheService.setProperty( epTaskPageContext.loadedObject.uid, 'accountabilityMismatchResponse', response );
        return response;
    } );
}

/**
 * Create tile(s) for Predecessors Mismatch
 * @param {Object} additionalProperties additionalProperties
 * @param {Array} targetBomLineIds configured data to show in tile
 * @param {Object} misMatchCountDetails count details to show in header
 * @param {Object} parentChildTilesMap configured data to show in tile
 * @param {Array} ignoredOperations List of ignored operations
 * @param {Object} changeSummaryDetails change summary details
 * @param {Object} relatedObjectsMap relatedObjectsMap of response
 */
function createTilesForPredecessorMismatch( additionalProperties, targetBomLineIds, misMatchCountDetails, parentChildTilesMap, ignoredOperations, changeSummaryDetails, relatedObjectsMap ) {
    targetBomLineIds && targetBomLineIds.forEach( targetNode => {
        const { sourceNode, configData } = additionalProperties;
        const status = changeSummaryDetails.status;
        //First check if relatedObjectsMap contains predecessors or scopeFlows. If yes, then only proceed with tile creation for predecessors.
        let targetChangeSummary = relatedObjectsMap[targetNode];
        const predecessors = targetChangeSummary?.additionalPropertiesMap2?.predecessors;
        const scopeFlows = targetChangeSummary?.additionalPropertiesMap2?.scopeFlows;

        if ( predecessors || scopeFlows ) {
            const mismatchObjects = [];
            predecessors && mismatchObjects.push( ...predecessors );
            scopeFlows && mismatchObjects.push( ...scopeFlows );
            if ( !parentChildTilesMap[targetNode] ) {
                parentChildTilesMap[targetNode] = {
                    CSPTileObjects: []
                };
            }

            let changeSummary = parentChildTilesMap[targetNode];
            if ( ignoredOperations && ignoredOperations.length > 0 && ignoredOperations.includes( targetNode ) ) {
                changeSummary.impactStatus = 'Ignored';
            }

            const changePropertyName = 'Mfg0predecessors';
            const targetOperation = cdm.getObject( targetNode );
            const plantBopOperation = targetNode;
            const productBopOperation = sourceNode;
            const occUid = sourceNode + '##' + targetNode + '##' + changePropertyName;
            changeSummary.sectionId = targetNode;
            let tileInfo = {
                item: targetOperation,
                parentItem: parent,
                occId: occUid,
                configData,
                plantBopOperation,
                productBopOperation,
                targetUid: targetNode,
                sourceNode,
                status,
                propertyChangeInfo: mismatchObjects,
                changePropertyName
            };

            let tile = generateTileForProductBopCompareChanges( epBvrConstants.MFG_BVR_OPERATION, tileInfo, changeSummary.impactStatus, true );
            misMatchCountDetails.partialMismatchCount++;
            changeSummary.CSPTileObjects.push( tile );
            changeSummary.parentObject = targetOperation;
            changeSummary.isVisible = changeSummary.CSPTileObjects.length > 0;
            changeSummary.impactStatus = changeSummary.impactStatus || '';
            changeSummary.changeSummaryContext = 'epProductBopTileContext';
        }
    } );
}

/**
 * Get Property info which is changed for Predecessors
 * @param {Object} propertyChangeInfo propertyChangeInfo
 * @returns {Object} object of property changed
 */
function getPropertyInfoForProdBOPForPredecessorMismatch( propertyChangeInfo ) {
    let currentUIValue = '';
    let oldUIValue = '';
    const propertyDisplayName = localeService.getLoadedText( 'changeIndicationMessages' ).displayNameForPredecessorsProperty;

    currentUIValue = getUIValueFromPropertyInfo( propertyChangeInfo, 0 );
    oldUIValue = getUIValueFromPropertyInfo( propertyChangeInfo, 1 );

    return [
        {
            currentUIValue,
            oldUIValue,
            propDisplayName: propertyDisplayName,
            propInternalName: 'Mfg0predecessors'
        }
    ];
}

/**
 * This internal API returns the string which contains comma separated UI values of property changes to show in tile
 * @param {Array} propertyChangeInfo array of property changes info
 * @param {Number} newOrOldUIValueIndex index to fetch value from array of current and old UI values

 * @returns {String} String which contains comma separated UI values of property changes to show in tile
 */
function getUIValueFromPropertyInfo( propertyChangeInfo, newOrOldUIValueIndex ) {
    return propertyChangeInfo && propertyChangeInfo.map( propInfo => {
        const propChangeInfo = propInfo.split( '##' );
        const objectUidForCurrentValue = propChangeInfo[newOrOldUIValueIndex];
        return objectUidForCurrentValue !== '' && cdm.getObject( objectUidForCurrentValue )?.props.object_string.uiValues[0];
    } ).filter( Boolean ).join( ', ' );
}

/**
 * Get Property info which is changed for activity
 * @param {Object} propertyChangeInfo property Change Info
 * @returns {Object} object of property changed
 */
function getPropertyInfoForProdBOPForActivityMismatch( propertyChangeInfo, additionalPropertiesMap2 ) {
    let currentUIValue = '';
    let oldUIValue = '';
    const propertyDisplayName = localeService.getLoadedText( 'changeIndicationMessages' ).displayNameForActivitiesProperty;

    const currentUIValueUid = propertyChangeInfo.split( '##' )[0];
    const oldUIValueUid = propertyChangeInfo.split( '##' )[1];

    currentUIValue = additionalPropertiesMap2 && additionalPropertiesMap2[currentUIValueUid] && additionalPropertiesMap2[currentUIValueUid][0];
    oldUIValue = additionalPropertiesMap2 && additionalPropertiesMap2[oldUIValueUid] && additionalPropertiesMap2[oldUIValueUid][0];
    return [
        {
            currentUIValue,
            oldUIValue,
            propDisplayName: propertyDisplayName,
            propInternalName: epBvrConstants.MFG_BVR_ACTIVITIES
        }
    ];
}

/**
 * Get Property info which is changed for attachments
 * @param {Object} propertyChangeInfo propertyChangeInfo
 * @returns {Object} object of property changed
 */
function getPropertyInfoForProdBOPForAttachmentMismatch( propertyChangeInfo ) {
    let currentUIValue = '';
    let oldUIValue = '';
    const propertyDisplayName = localeService.getLoadedText( 'changeIndicationMessages' ).displayNameForAttachmentProperty;

    currentUIValue = getUIValueFromPropertyInfo( propertyChangeInfo, 0 );
    oldUIValue = getUIValueFromPropertyInfo( propertyChangeInfo, 1 );

    return [
        {
            currentUIValue,
            oldUIValue,
            propDisplayName: propertyDisplayName,
            propInternalName: 'Attachments'
        }
    ];
}

/**
 * Get Property info which is changed for variant rollup
 * @param {Object} propertyChangeInfo propertyChangeInfo
 * @returns {Object} object of property changed
 */
function getPropertyInfoForProdBOPForVariantsRollupMismatch( propertyChangeInfo ) {
    let currentUIValue = '';
    let oldUIValue = '';
    const propertyDisplayName = localeService.getLoadedText( 'changeIndicationMessages' ).displayNameForVariantsRollupProperty;

    const propChangeInfo = propertyChangeInfo[0].split( '##' );
    currentUIValue = propChangeInfo[0];
    oldUIValue = propChangeInfo[1];

    return [
        {
            currentUIValue,
            oldUIValue,
            propDisplayName: propertyDisplayName,
            propInternalName: 'VariantsRollup'
        }
    ];
}

/**
 * Create tile(s) for Activities mismatch
 * @param {Object} additionalProperties additionalProperties
 * @param {Array} targetBomLineIds configured data to show in tile
 * @param {Object} misMatchCountDetails count details to show in header
 * @param {Object} parentChildTilesMap configured data to show in tile
 * @param {Array} ignoredOperations list of ignored operations
 * @param {Object} changeSummaryDetails configured data to show in tile
 * @param {Object} relatedObjectsMap relatedObjectsMap received from responce
 */
function createTilesForActivityMismatch( additionalProperties, targetBomLineIds, misMatchCountDetails, parentChildTilesMap, ignoredOperations, changeSummaryDetails, relatedObjectsMap ) {
    const { sourceNode, serviceData, configData } = additionalProperties;
    const status = changeSummaryDetails.status;

    targetBomLineIds && targetBomLineIds.forEach( targetNode => {
        //First check if relatedObjectsMap contains activities. If yes, then only proceed with tile creation for activities.
        let targetChangeSummary = relatedObjectsMap[targetNode];
        const activities = targetChangeSummary?.additionalPropertiesMap2?.activities;
        const additionalPropertiesMap2 = targetChangeSummary?.additionalPropertiesMap2;
        if ( activities ) {
            if ( !parentChildTilesMap[targetNode] ) {
                parentChildTilesMap[targetNode] = {
                    CSPTileObjects: []
                };
            }

            let changeSummary = parentChildTilesMap[targetNode];
            if ( ignoredOperations && ignoredOperations.length > 0 && ignoredOperations.includes( targetNode ) ) {
                changeSummary.impactStatus = 'Ignored';
            }

            const changePropertyName = epBvrConstants.MFG_BVR_ACTIVITIES;
            const targetOperation = cdm.getObject( targetNode );
            const plantBopOperation = targetNode;
            const productBopOperation = sourceNode;
            const occUid = sourceNode + '##' + targetNode;
            changeSummary.sectionId = targetNode;

            activities.forEach( activity => {
                let tileInfo = {
                    item: targetOperation,
                    parentItem: parent,
                    occId: occUid + '##' + activity,
                    configData,
                    plantBopOperation,
                    productBopOperation,
                    targetUid: targetNode,
                    sourceNode,
                    status,
                    serviceData,
                    propertyChangeInfo: activity,
                    changePropertyName

                };

                let tile = generateTileForProductBopCompareChanges( epBvrConstants.MFG_BVR_OPERATION, tileInfo, changeSummary.impactStatus, true, additionalPropertiesMap2 );
                misMatchCountDetails.partialMismatchCount++;
                changeSummary.CSPTileObjects.push( tile );
            } );
            changeSummary.parentObject = targetOperation;
            changeSummary.isVisible = changeSummary.CSPTileObjects.length > 0;
            changeSummary.impactStatus = changeSummary.impactStatus || '';
            changeSummary.changeSummaryContext = 'epProductBopTileContext';
        }
    } );
}

/**
 * Create tile(s) for Attachments Mismatch
 * @param {Object} additionalProperties additionalProperties
 * @param {Array} targetBomLineIds configured data to show in tile
 * @param {Object} misMatchCountDetails count details to show in header
 * @param {Object} parentChildTilesMap configured data to show in tile
 * @param {Array} ignoredOperations List of ignoredOperations
 * @param {Object} changeSummaryDetails configured data to show in tile
 * @param {Object} relatedObjectsMap relatedObjectsMap
 */
function createTilesForAttachmentMismatch( additionalProperties, targetBomLineIds, misMatchCountDetails, parentChildTilesMap, ignoredOperations, changeSummaryDetails, relatedObjectsMap ) {
    targetBomLineIds && targetBomLineIds.forEach( targetNode => {
        const { sourceNode, configData } = additionalProperties;
        const status = changeSummaryDetails.status;
        //First check if relatedObjectsMap contains Dataset. If yes, then only proceed with tile creation for attachments.
        let targetChangeSummary = relatedObjectsMap[targetNode];
        let attachments = targetChangeSummary?.additionalPropertiesMap2?.Dataset;
        attachments = attachments && attachments.filter( obj => {
            const datasetForCurrentValue = cdm.getObject( obj.split( '#' )[0] );
            return !mfeTypeUtils.isOfType( datasetForCurrentValue, 'MEOpTimeAnalysis' );
        } );

        if ( attachments && attachments.length > 0 ) {
            if ( !parentChildTilesMap[targetNode] ) {
                parentChildTilesMap[targetNode] = {
                    CSPTileObjects: []
                };
            }

            let changeSummary = parentChildTilesMap[targetNode];
            if ( ignoredOperations && ignoredOperations.length > 0 && ignoredOperations.includes( targetNode ) ) {
                changeSummary.impactStatus = 'Ignored';
            }

            const changePropertyName = 'Attachments';
            const targetOperation = cdm.getObject( targetNode );
            const plantBopOperation = targetNode;
            const productBopOperation = sourceNode;
            const occUid = sourceNode + '##' + targetNode + '##' + changePropertyName;
            changeSummary.sectionId = targetNode;
            let tileInfo = {
                item: targetOperation,
                parentItem: parent,
                occId: occUid,
                configData,
                plantBopOperation,
                productBopOperation,
                targetUid: targetNode,
                sourceNode,
                status,
                propertyChangeInfo: attachments,
                changePropertyName

            };

            let tile = generateTileForProductBopCompareChanges( epBvrConstants.MFG_BVR_OPERATION, tileInfo, changeSummary.impactStatus, true );
            misMatchCountDetails.partialMismatchCount++;
            changeSummary.CSPTileObjects.push( tile );
            changeSummary.parentObject = targetOperation;
            changeSummary.isVisible = changeSummary.CSPTileObjects.length > 0;
            changeSummary.impactStatus = changeSummary.impactStatus || '';
            changeSummary.changeSummaryContext = 'epProductBopTileContext';
        }
    } );
}

/**
 * Create tile(s) for Variants Rollup Mismatch
 * @param {Object} additionalProperties additionalProperties
 * @param {Array} targetBomLineIds configured data to show in tile
 * @param {Object} misMatchCountDetails count details to show in header
 * @param {Object} parentChildTilesMap configured data to show in tile
 * @param {Array} ignoredOperations List of ignored operations
 * @param {Object} changeSummaryDetails change summary details
 * @param {Object} relatedObjectsMap relatedObjectsMap of response
 */
function createTilesForVariantsRollupMismatch( additionalProperties, targetBomLineIds, misMatchCountDetails, parentChildTilesMap, ignoredOperations, changeSummaryDetails, relatedObjectsMap ) {
    targetBomLineIds && targetBomLineIds.forEach( targetNode => {
        const { sourceNode, configData } = additionalProperties;
        const status = changeSummaryDetails.status;
        //First check if relatedObjectsMap contains variantRollup. If yes, then only proceed with tile creation.
        let targetChangeSummary = relatedObjectsMap[targetNode];
        const variantRollup = targetChangeSummary?.additionalPropertiesMap2?.variantRollup;

        if ( variantRollup ) {
            if ( !parentChildTilesMap[targetNode] ) {
                parentChildTilesMap[targetNode] = {
                    CSPTileObjects: []
                };
            }

            let changeSummary = parentChildTilesMap[targetNode];
            if ( ignoredOperations && ignoredOperations.length > 0 && ignoredOperations.includes( targetNode ) ) {
                changeSummary.impactStatus = 'Ignored';
            }

            const changePropertyName = 'VariantsRollup';
            const targetOperation = cdm.getObject( targetNode );
            const plantBopOperation = targetNode;
            const productBopOperation = sourceNode;
            const occUid = sourceNode + '##' + targetNode + '##' + changePropertyName;
            changeSummary.sectionId = targetNode;
            let tileInfo = {
                item: targetOperation,
                parentItem: parent,
                occId: occUid,
                configData,
                plantBopOperation,
                productBopOperation,
                targetUid: targetNode,
                sourceNode,
                status,
                propertyChangeInfo: variantRollup,
                changePropertyName
            };

            let tile = generateTileForProductBopCompareChanges( epBvrConstants.MFG_BVR_OPERATION, tileInfo, changeSummary.impactStatus, true );
            misMatchCountDetails.partialMismatchCount++;
            changeSummary.CSPTileObjects.push( tile );
            changeSummary.parentObject = targetOperation;
            changeSummary.isVisible = changeSummary.CSPTileObjects.length > 0;
            changeSummary.impactStatus = changeSummary.impactStatus || '';
            changeSummary.changeSummaryContext = 'epProductBopTileContext';
        }
    } );
}

/**
 * This method creates a tile for newly added operations for product bop plant bop compare
 * @param {Object} sourceNode source node uid
 * @param {Object} missingInTargetOperations missing in target operation map
 * @param {Object} configData config data
 */
function createTilesForAddedOperations( sourceNode, missingInTargetOperations, configData, misMatchCountDetails ) {
    let operation = cdm.getObject( sourceNode );
    let parentOfOp = operation.props?.bl_parent?.dbValues[0];
    let tileInfo = {
        item: operation,
        parentItem: parentOfOp,
        occId: sourceNode,
        configData,
        targetUid: null,
        sourceNode,
        productBopOperation: sourceNode,
        status: [ '00' ]
    };

    let tile = generateTileForProductBopCompareChanges( epBvrConstants.MFG_BVR_OPERATION, tileInfo );
    tile.isVisible = true;
    missingInTargetOperations.CSPTileObjects.push( tile );
    misMatchCountDetails.newAdditionsCount++;
}

/**
 * This method creates a tile for newly added operations for product bop plant bop compare
 * @param {Object} additionalProperties additionalProperties
 * @param {Object} targetBomLineIds targetBomLineIds
 * @param {Object} misMatchCountDetails count details to show in header
 * @param {Object} parentChildTilesMap parentChildTilesMap
 * @param {Array} ignoredOperations ignoredOperations
 * @param {Object} changeSummaryDetails changeSummaryDetails
 * @param {Object} missingInSourceOperations missingInSourceOperations
 */
function createTilesForChangeProperties( additionalProperties, targetBomLineIds, misMatchCountDetails, parentChildTilesMap, ignoredOperations, changeSummaryDetails, missingInSourceOperations ) {
    const { sourceObject, sourceNode, serviceData, configData } = additionalProperties;
    let changedProperties = changeSummaryDetails?.changedProperties;
    let status = changeSummaryDetails.status;

    targetBomLineIds.forEach( targetNode => {
        if ( !parentChildTilesMap[targetNode] ) {
            parentChildTilesMap[targetNode] = {
                CSPTileObjects: []
            };
        }

        let changeSummary = parentChildTilesMap[targetNode];
        if ( ignoredOperations && ignoredOperations.length > 0 ) {
            if ( ignoredOperations.includes( targetNode ) ) {
                changeSummary.impactStatus = 'Ignored';
            }
        }
        let target = cdm.getObject( targetNode );
        let parent = target?.props?.bl_parent?.dbValues[0];
        changeSummary.sectionId = targetNode;

        if ( parent && target.uid && sourceObject && sourceObject.modelType?.typeHierarchyArray?.includes( epBvrConstants.MFG_BVR_OPERATION ) ) {
            changedProperties.forEach( changeProperty => {
                let occUid = sourceNode + getDelimiterKey() + target.uid + getDelimiterKey() + changeProperty;
                let tileInfo = {
                    item: target,
                    parentItem: parent,
                    occId: occUid,
                    configData,
                    plantBopOperation: targetNode,
                    productBopOperation: sourceNode,
                    targetUid: targetNode,
                    sourceNode,
                    changePropertyName: changeProperty,
                    status,
                    serviceData
                };

                let tile = generateTileForProductBopCompareChanges( epBvrConstants.MFG_BVR_OPERATION, tileInfo, changeSummary.impactStatus, true );

                changeSummary.CSPTileObjects.push( tile );
                misMatchCountDetails.partialMismatchCount++;
            } );
            changeSummary.parentObject = target;
            changeSummary.isVisible = changeSummary.CSPTileObjects.length > 0;
            changeSummary.impactStatus = changeSummary.impactStatus || '';
            changeSummary.changeSummaryContext = 'epProductBopTileContext';
        }
    } );
}

/**
 *
 * @param {string} uid uid
 * @param {string} sourceNode sourceNode Uid
 * @param {Object} changeSummaryDetails change summary details
 * @param {Object} parentChildTilesMap parentChildTilesMap
 * @param {Array} ignoredOperations ignoredOperations
 * @param {Object} misMatchCountDetails count details to show in header
 * @param {Object} configData configData
 */
function createTilesForConsumedPartsBasedOnOccuranceType( uid, sourceNode, changeSummaryDetails, parentChildTilesMap, ignoredOperations, misMatchCountDetails, configData ) {
    const { plantBopOperation, productBopOperation, relationType, modelType, changedAssignments } = changeSummaryDetails;

    if ( !parentChildTilesMap[plantBopOperation] ) {
        parentChildTilesMap[plantBopOperation] = {
            CSPTileObjects: []
        };
    }
    let changeSummary = parentChildTilesMap[plantBopOperation];
    if ( ignoredOperations && ignoredOperations.length > 0 ) {
        if ( ignoredOperations.includes( plantBopOperation ) ) {
            changeSummary.impactStatus = 'Ignored';
        }
    }
    let target = cdm.getObject( plantBopOperation );
    let parent = target?.props?.bl_parent?.dbValues[0];
    changeSummary.sectionId = plantBopOperation;
    let tileInfo = {
        item: target,
        parentItem: parent,
        occId: uid,
        configData,
        plantBopOperation,
        productBopOperation,
        targetUid: productBopOperation,
        sourceNode,
        modelType,
        relationType,
        status: [ '00' ],
        changedAssignments
    };

    let tile = generateTileForProductBopCompareChanges( epBvrConstants.MFG_BVR_PART, tileInfo, changeSummary.impactStatus, true );
    tile.changePropertyName = 'Assignments';
    misMatchCountDetails.partialMismatchCount++;
    changeSummary.CSPTileObjects.push( tile );
    changeSummary.parentObject = target;
    changeSummary.isVisible = changeSummary.CSPTileObjects.length > 0;
    changeSummary.impactStatus = changeSummary.impactStatus || '';
    changeSummary.changeSummaryContext = 'epProductBopTileContext';
}

/**
 *
 * @param {string} uid uid
 * @param {string} sourceObject source object
 * @param {Object} changeSummaryDetails change summary details
 * @param {Object} parentChildTilesMap parentChildTilesMap
 * @param {Array} ignoredOperations ignoredOperations
 * @param {Object} misMatchCountDetails count details to show in header
 * @param {Object} configData configData
 * @param {string} assignment assignment type
 */
function createTilesForMissingInTargetAssignments( uid, sourceObject, changeSummaryDetails, parentChildTilesMap, ignoredOperations, misMatchCountDetails, configData, assignment ) {
    const { targetParentLines, relationType, modelType } = changeSummaryDetails;

    const plantBopOperation = targetParentLines[0];

    if ( !parentChildTilesMap[plantBopOperation] ) {
        parentChildTilesMap[plantBopOperation] = {
            CSPTileObjects: []
        };
    }
    let changeSummary = parentChildTilesMap[plantBopOperation];
    if ( ignoredOperations && ignoredOperations.length > 0 ) {
        if ( ignoredOperations.includes( plantBopOperation ) ) {
            changeSummary.impactStatus = 'Ignored';
        }
    }

    let target = cdm.getObject( plantBopOperation );
    let parent = target?.props?.bl_parent?.dbValues[0];
    changeSummary.sectionId = plantBopOperation;
    let tileInfo = {
        item: target,
        parentItem: parent,
        occId: uid,
        configData,
        plantBopOperation,
        productBopOperation: null,
        targetUid: plantBopOperation,
        sourceNode: uid,
        modelType,
        relationType,
        status: [ 7 ],
        changedAssignments: [ sourceObject ]
    };

    let tile = generateTileForProductBopCompareChanges( assignment, tileInfo, changeSummary.impactStatus, true );
    tile.assignmentType = assignment;
    tile.changePropertyName = 'Assignments';
    tile.missingInTargetAssignment = uid;
    misMatchCountDetails.partialMismatchCount++;
    changeSummary.CSPTileObjects.push( tile );
    changeSummary.parentObject = target;
    changeSummary.isVisible = changeSummary.CSPTileObjects.length > 0;
    changeSummary.impactStatus = changeSummary.impactStatus || '';
    changeSummary.changeSummaryContext = 'epProductBopTileContext';
}

/**
 * This method creates a tile for a change

 * @param {Object} tileInfo tile properties

 * @param {Object} propertyInfoForProdBOP properties to add in propertyInfo


 * @returns {Object} tile
 */
function generateTileForProductBopCompareChanges( type, tileInfo, impactStatus, setPropertyInfo, additionalPropertiesMap2 = [] ) {
    const { targetUid, sourceNode, item, parentItem, occId, configData, plantBopOperation,
        productBopOperation, status, changePropertyName, serviceData, changedAssignments, relationType, propertyChangeInfo, modelType } = tileInfo;

    let tile = tileInstance.createTile( item, parentItem, occId );
    if ( status ) {
        let changedType = {
            showType: true,
            type: impactStatus || epLoadConstants.ACCOUNTABILITY_MISMATCH_RESPONSE_MAP[status[0]],
            intType: impactStatus === 'Ignored' ? '01' : status[0],
            typeWithoutImpact: epLoadConstants.ACCOUNTABILITY_MISMATCH_RESPONSE_MAP[status[0]],
            intTypeWithoutImpact: status[0]
        };
        tile.changeType = changedType;
    }
    if ( setPropertyInfo ) {
        let propertyInfo;
        if ( type === epBvrConstants.MFG_BVR_OPERATION ) {
            if ( changePropertyName === 'Mfg0predecessors' ) {
                propertyInfo = getPropertyInfoForProdBOPForPredecessorMismatch( propertyChangeInfo );
                tile.changeType.type = impactStatus || epLoadConstants.ACCOUNTABILITY_MISMATCH_RESPONSE_MAP['03'];
                tile.changeType.intType = impactStatus === 'Ignored' ? '01' : '03';
            } else if ( changePropertyName === epBvrConstants.MFG_BVR_ACTIVITIES ) {
                propertyInfo = getPropertyInfoForProdBOPForActivityMismatch( propertyChangeInfo, additionalPropertiesMap2 );
                tile.changeType.type = impactStatus || epLoadConstants.ACCOUNTABILITY_MISMATCH_RESPONSE_MAP['04'];
                tile.changeType.intType = impactStatus === 'Ignored' ? '01' : '04';
            } else if ( changePropertyName === 'Attachments' ) {
                propertyInfo = getPropertyInfoForProdBOPForAttachmentMismatch( propertyChangeInfo );
                tile.changeType.type = impactStatus || epLoadConstants.ACCOUNTABILITY_MISMATCH_RESPONSE_MAP['05'];
                tile.changeType.intType = impactStatus === 'Ignored' ? '01' : '05';
            } else if ( changePropertyName === 'VariantsRollup' ) {
                propertyInfo = getPropertyInfoForProdBOPForVariantsRollupMismatch( propertyChangeInfo );
                tile.changeType.type = impactStatus || epLoadConstants.ACCOUNTABILITY_MISMATCH_RESPONSE_MAP['06'];
                tile.changeType.intType = impactStatus === 'Ignored' ? '01' : '06';
            } else {
                propertyInfo = getPropertyInfoForProdBOP( targetUid, sourceNode, changePropertyName, serviceData );
            }
        } else {
            propertyInfo = getPropertyInfoForManualAssignments( changedAssignments, relationType );
        }
        tile.changeProperty = {};
        tile.changeProperty.propertyInfo = propertyInfo;
        tile.changeProperty.showProperty = Boolean( propertyInfo.length > 0 );
    }

    if ( relationType && modelType ) {
        tile.modelType = modelType;
        tile.relationTypes = [ relationType ];
    }
    tile.configData = configData;
    if ( changePropertyName ) {
        tile.changePropertyName = changePropertyName;
    }
    tile.showIndication = true;
    tile.sourceUid = sourceNode;
    tile.targetUid = targetUid;
    tile.plantBopOperation = plantBopOperation;
    if ( productBopOperation ) {
        tile.productBopOperation = productBopOperation;
    }
    tile.changeSummaryContext = 'epProductBopTileContext';

    if ( impactStatus && impactStatus === 'Ignored' || impactStatus === 'Removed' ) {
        tile.isHandle = true;
        tile.showIndication = false;
    }
    let subTilesInfo = getSubTilesInfoForProductBOP( tile );
    if ( subTilesInfo ) {
        tile.subTilesInfo = subTilesInfo;
    }
    return tile;
}

/**
 * Get parents object list of all target nodes
 * @param {Object} relatedObjectsMap relatedObjectsMap of compare response
 * @returns {Set} set of targetNodes
 */
function loadParentForAllTargetNodes( relatedObjectsMap ) {
    const allTargetNodeUIDs = new Set();
    // need to modify once missing in source/ target and added parts data available
    Object.keys( relatedObjectsMap ).forEach( uid => {
        if ( relatedObjectsMap[uid].additionalPropertiesMap2 ) {
            if ( relatedObjectsMap[uid].additionalPropertiesMap2.targetBomLineIds?.length > 0 ) {
                relatedObjectsMap[uid].additionalPropertiesMap2.targetBomLineIds.forEach( id => allTargetNodeUIDs.add( id ) );
            }
        }
    } );

    return allTargetNodeUIDs;
}

/**
 * Get subtile for productBOP plantBop compare change summary tile
 * @param {Object} tile change summary tile
 * @returns {Object} object of subtile
 */
function getSubTilesInfoForProductBOP( tile ) {
    const changeType = tile.changeType?.type;
    const isHandle = tile.isHandle;
    let subTilesInfo = null;
    let subTileContext = 'epProductBopTileContext';
    subTilesInfo = tileInstance.createSubTiles( subTileContext );
    let breadCrumb = [];
    updateBreadCrumbInfo( breadCrumb, tile.vmo.uid, 1 );
    let info = tileInstance.createSubTile( tile.vmo.uid, tile.changeType.intType, breadCrumb, changeType, subTileContext );
    info.plantBopOperation = tile.plantBopOperation;
    info.productBopOperation = tile.productBopOperation;
    info.isHandle = isHandle;
    subTilesInfo.contextInfo.push( info );
    tileInstance.updateSubTilesDisableStatus( subTilesInfo );
    return subTilesInfo;
}

/**
 * Propagate change
 * @param {commandContext} commandContext commandContext
 */
function epPropagateChange( commandContext ) {
    registerReloadForAccountabilityMismatch();
    const { productBopOperation, plantBopOperation, changePropertyName, occurrenceUid, tileContext, cspContext, relationTypes, modelType } = commandContext;

    const source = cdm.getObject( productBopOperation );
    const target = cdm.getObject( plantBopOperation );
    let isOccPropertyModified = 'false';
    const saveWriter = saveInputWriterService.get();
    saveWriter.addRelatedObjects( target.props.bl_parent.dbValue );
    //add parent of tile to the related objects in case it is released and need to be revised
    const tileParentObject = cdm.getObject( target.props.bl_parent.dbValues[0] );
    saveWriter.addRelatedObjects( [ tileParentObject ] );

    const tilesToUpdate = [ occurrenceUid ];

    const propagateChanges = {};

    if ( modelType === epBvrConstants.MFG_BVR_PART ) {
        propagateChanges.Mfg0manual_assignments = {
            ProductRelationTypes: relationTypes
        };
    }
    if ( modelType === epBvrConstants.MFG_BVR_RESOURCE ) {
        propagateChanges.Mfg0manual_assignments = {
            ToolRelationTypes: relationTypes
        };
    }
    if ( changePropertyName && changePropertyName !== 'Assignments' ) {
        if ( changePropertyName === 'Mfg0predecessors' ) {
            propagateChanges.Mfg0predecessors = {
                RelationName: [ 'Mfg0predecessors' ]
            };
            isOccPropertyModified = 'true';
        } else if ( changePropertyName === epBvrConstants.MFG_BVR_ACTIVITIES ) {
            //Code to update all activity tiles even if user clicked on single activity propagate, as we are propagating all activities at server
            let parentCSPTileObjects = cspContext.impactedBOPNodes.filter( impactedBOPNode => commandContext.plantBopOperation === impactedBOPNode.sectionId );
            tilesToUpdate.pop();
            parentCSPTileObjects && parentCSPTileObjects[0].CSPTileObjects.forEach( tile => {
                if ( !tile.isHandle && tile.changePropertyName === epBvrConstants.MFG_BVR_ACTIVITIES ) {
                    tilesToUpdate.push( tile.occurrenceUid );
                }
            } );

            propagateChanges.Mfg0root_activity = {
                Mfg0predecessors: [],
                Mfg0sub_elements: [],
                RelationName: [
                    'Mfg0root_activity'
                ],
                propNames: [
                    'al_activity_object_name',
                    'al_activity_object_desc',
                    'al_activity_current_name',
                    'al_activity_current_desc',
                    'al_activity_object_string',
                    'al_activity_long_description',
                    'al_activity_time_system_code',
                    'al_activity_time_system_category',
                    'al_activity_time_system_frequency',
                    'al_activity_time_system_unit_time',
                    'al_activity_time',
                    'al_activity_calc_time',
                    'al_activity_duration_time',
                    'al_activity_work_time',
                    'al_activity_start_time',
                    'al_activity_calc_start_time',
                    'me_cl_object_name',
                    'me_cl_object_desc',
                    'me_cl_current_name',
                    'me_cl_current_desc',
                    'me_cl_display_string'
                ]
            };
        } else if ( changePropertyName === 'Attachments' ) {
            propagateChanges.Mfg0datasets_forms = {
                RelationName: [
                    'Mfg0datasets_forms'
                ]
            };
        } else if ( changePropertyName === 'VariantsRollup' ) {
            propagateChanges.Mfg0rollup_variant_formula = {
                RelationName: [
                    'Mfg0rollup_variant_formula'
                ]
            };
            isOccPropertyModified = 'true';
        } else {
            propagateChanges.Mfg0properties = { propNames: [ changePropertyName ] };
            /*If propagattion is done for occurrence level property changes, then set isOccPropertyModified to true. Else it is defaulted to false.*/
            if ( occurrencePropertiesToCheckForModification.includes( changePropertyName ) ) {
                isOccPropertyModified = 'true';
            }
        }
    }

    saveWriter.addPropagateAllProperties( productBopOperation, plantBopOperation, propagateChanges, isOccPropertyModified );
    return epSaveService.saveChanges( saveWriter, true, [ source, target ] ).then( ( response ) => {
        if ( response?.ServiceData?.modelObjects ) {
            let misMatchCountDetails = { ...cspContext.misMatchCountDetails };
            misMatchCountDetails.partialMismatchCount = cspContext.misMatchCountDetails.partialMismatchCount - tilesToUpdate.length;
            const updatedTileContext = {
                tilesToUpdate,
                updatedStatus: 'Propagated'
            };
            mfeViewModelUtils.mergeValueInAtomicData( cspContext, { misMatchCountDetails, showConfirmationCSPRefresh: false } );
            mfeViewModelUtils.mergeValueInAtomicData( tileContext, updatedTileContext );
            updateMismatchCountIntoChips( misMatchCountDetails );
            if ( Object.hasOwn( propagateChanges, 'Mfg0predecessors' ) ) {
                eventBus.publish( 'awGraph.initialized' );
            }
            epReloadService.unregisterReloadInput( ALLOCATION_INDICATION_RELOAD );
        }
    } );
}

/**
 * Propagate change
 * @param {commandContext} commandContext commandContext
 */
async function epPropagateAllChanges( commandContext ) {
    registerReloadForAccountabilityMismatch();
    const tilesToUpdate = [];
    const changeProperties = [];
    const tileContext = commandContext.tileContext;
    const cspContext = commandContext.cspContext;
    const propagationBehavioursToConsiderForAutoRevise = [ 'Mfg0predecessors', epBvrConstants.MFG_BVR_ACTIVITIES, 'VariantsRollup', 'Attachments' ];
    if ( commandContext.CSPTileObjects?.length > 0 ) {
        let productBopOperation;
        const { plantBopOperation } = commandContext.CSPTileObjects[0];
        let source;
        const target = cdm.getObject( plantBopOperation );

        const Mfg0properties = {
            propNames: []
        };
        const Mfg0manual_assignments = {
            ProductRelationTypes: [],
            ToolRelationTypes: []
        };

        const Mfg0predecessors = {
            RelationName: [ 'Mfg0predecessors' ]
        };

        const Mfg0root_activity = {
            Mfg0predecessors: [],
            Mfg0sub_elements: [],
            RelationName: [
                'Mfg0root_activity'
            ],
            propNames: [
                'al_activity_object_name',
                'al_activity_object_desc',
                'al_activity_current_name',
                'al_activity_current_desc',
                'al_activity_object_string',
                'al_activity_long_description',
                'al_activity_time_system_code',
                'al_activity_time_system_category',
                'al_activity_time_system_frequency',
                'al_activity_time_system_unit_time',
                'al_activity_time',
                'al_activity_calc_time',
                'al_activity_duration_time',
                'al_activity_work_time',
                'al_activity_start_time',
                'al_activity_calc_start_time',
                'me_cl_object_name',
                'me_cl_object_desc',
                'me_cl_current_name',
                'me_cl_current_desc',
                'me_cl_display_string'
            ]
        };

        const Mfg0datasets_forms = {
            RelationName: [
                'Mfg0datasets_forms'
            ]
        };

        const Mfg0rollup_variant_formula = {
            RelationName: [
                'Mfg0rollup_variant_formula'
            ]
        };
        let isOccPropertyModified = 'false';
        let isPredecessorModified = 'false';

        const missingInTilesToRemove = {
            plantBopOperation,
            vmo: target,
            tilesToRemove: []
        };

        commandContext.CSPTileObjects.forEach( tile => {
            if ( !tile.isHandle ) {
                /*Check if we are putting only those properties in Mfg0properties which are actually mentioned in response of load call for accountabilityMismatch
                Rest of the properties are added separataely in propagate input.*/
                if ( tile.missingInTargetAssignment ) {
                    missingInTilesToRemove.tilesToRemove.push( tile );
                }
                if ( !productBopOperation && tile.productBopOperation ) {
                    productBopOperation = tile.productBopOperation;
                    source = cdm.getObject( productBopOperation );
                }
                if ( tile.changePropertyName && tile.changePropertyName !== 'Assignments' ) {
                    if ( !propagationBehavioursToConsiderForAutoRevise.includes( tile.changePropertyName ) ) {
                        Mfg0properties.propNames.push( tile.changePropertyName );
                    }
                    /*If propagattion is done for occurrence level property changes, then set isOccPropertyModified to true. Else it is defaulted to false.*/
                    if ( occurrencePropertiesToCheckForModification.includes( tile.changePropertyName ) || tile.changePropertyName === 'Mfg0predecessors' || tile.changePropertyName === 'VariantsRollup' ) {
                        isOccPropertyModified = 'true';
                        if ( tile.changePropertyName === 'Mfg0predecessors' ) {
                            isPredecessorModified = 'true';
                        }
                    }
                } else if ( tile.relationTypes?.length === 1 ) {
                    if ( tile.modelType === epBvrConstants.MFG_BVR_PART ) {
                        Mfg0manual_assignments.ProductRelationTypes.push( tile.relationTypes[0] );
                    }
                    if ( tile.modelType === epBvrConstants.MFG_BVR_RESOURCE ) {
                        Mfg0manual_assignments.ToolRelationTypes.push( tile.relationTypes[0] );
                    }
                }
                tilesToUpdate.push( tile.occurrenceUid );
            }
        } );

        const propagateChanges = {
            Mfg0manual_assignments, Mfg0properties, Mfg0predecessors, Mfg0root_activity, Mfg0datasets_forms, Mfg0rollup_variant_formula
        };

        if ( missingInTilesToRemove.tilesToRemove.length > 0 ) {
            await epUnassignAssignmentsCSPAction( commandContext, missingInTilesToRemove );
            if ( !productBopOperation ) {
                updateCSPContextAndMismatchCount( tilesToUpdate, cspContext, tileContext );
            }
        }
        const saveWriter = saveInputWriterService.get();

        //add parent of tile to the related objects in case it is released and need to be revised
        const tileParentObject = cdm.getObject( target.props.bl_parent.dbValues[0] );
        saveWriter.addRelatedObjects( [ tileParentObject ] );

        saveWriter.addPropagateAllProperties( productBopOperation, plantBopOperation, propagateChanges, isOccPropertyModified );
        return epSaveService.saveChanges( saveWriter, true, [ source, target ] ).then( ( response ) => {
            if ( response?.ServiceData?.modelObjects ) {
                updateCSPContextAndMismatchCount( tilesToUpdate, cspContext, tileContext, isPredecessorModified );
            }
            epReloadService.unregisterReloadInput( ALLOCATION_INDICATION_RELOAD );
        } );
    }
}


/**
 * Update tile in csp context
 * @param {Array} tilesToUpdate tilesToUpdate
 * @param {Object} cspContext CSP context
 * @param {string} tileContext tile context
 */
function updateCSPContextAndMismatchCount( tilesToUpdate, cspContext, tileContext, isPredecessorModified = false ) {
    const updatedTileContext = {
        tilesToUpdate,
        updatedStatus: 'Propagated'
    };
    let misMatchCountDetails = { ...cspContext.misMatchCountDetails };
    misMatchCountDetails.partialMismatchCount = cspContext.misMatchCountDetails.partialMismatchCount - tilesToUpdate.length;
    mfeViewModelUtils.mergeValueInAtomicData( cspContext, { misMatchCountDetails, showConfirmationCSPRefresh: false } );
    mfeViewModelUtils.mergeValueInAtomicData( tileContext, updatedTileContext );
    updateMismatchCountIntoChips( misMatchCountDetails );
    if ( isPredecessorModified === 'true' ) {
        eventBus.publish( 'awGraph.initialized' );
    }
}

/**
 * Update tile in csp context
 * @param {Array} tilesToUpdate tilesToUpdate
 * @param {Object} cspContext CSP context
 * @param {string} status status to update
 */
function updateProductBopPlantBopCompareTiles( tilesToUpdate, cspContext, status ) {
    if ( tilesToUpdate?.length > 0 ) {
        if ( cspContext.impactedBOPNodes || cspContext.missingInSourceOperations ) {
            let clonedImpactedBOPNodes = _.cloneDeep( cspContext.impactedBOPNodes );
            let impactedBOPNodes = [ ...clonedImpactedBOPNodes, cspContext.missingInSourceOperations ];
            let changeType;
            let reloadAreas = {};
            impactedBOPNodes.forEach( ( section, sectionIndex ) => {
                if ( section.CSPTileObjects ) {
                    let tileToUpdateAvailable = false;
                    section.CSPTileObjects.forEach( ( tile, tileIndex ) => {
                        if ( tilesToUpdate.includes( tile.occurrenceUid ) ) {
                            if ( tile.changePropertyName === epBvrConstants.MFG_BVR_ACTIVITIES ) {
                                reloadAreas.reloadActivitiesArea = true;
                            } else if ( tile.changePropertyName === 'Attachments' || tile.changePropertyName === 'Assignments' ) {
                                reloadAreas.reloadDetailsArea = true;
                            }
                            tileToUpdateAvailable = true;
                            impactedBOPNodes[sectionIndex].CSPTileObjects[tileIndex].isHandle = status !== 'Restored';

                            impactedBOPNodes[sectionIndex].CSPTileObjects[tileIndex].showIndication = status === 'Restored';
                            impactedBOPNodes[sectionIndex].CSPTileObjects[tileIndex].changeType.type = status === 'Restored' ? tile.changeType.typeWithoutImpact : status;
                            if ( impactedBOPNodes[sectionIndex].CSPTileObjects[tileIndex].subTilesInfo?.contextInfo ) {
                                impactedBOPNodes[sectionIndex].CSPTileObjects[tileIndex].subTilesInfo?.contextInfo.forEach( info => info.isHandle = status !== 'Restored' );
                            }
                        }
                    } );
                    if ( tileToUpdateAvailable ) {
                        let changedTile = impactedBOPNodes[sectionIndex].CSPTileObjects.find( tile => !tile.isHandle );
                        if ( !changedTile ) {
                            impactedBOPNodes[sectionIndex].impactStatus = status;
                        } else {
                            impactedBOPNodes[sectionIndex].impactStatus = '';
                        }
                    }
                }
            } );
            mfeViewModelUtils.mergeValueInAtomicData( cspContext, { impactedBOPNodes } );
            if ( status === 'Propagated' ) {
                mfeViewModelUtils.mergeValueInAtomicData( cspContext, reloadAreas );
            }
        }
    }
}

/**
 * Get Property info which is changed
 * @param {string} targetNode target node to compare
 * @param {string} sourceNode source node to compare
 * @param {string} changeProperty change property to compare ex. bl_formula
 * @param {Object} serviceData serviceData containing source and target
 * @returns {Object} object of property changed
 */
function getPropertyInfoForProdBOP( targetNode, sourceNode, changeProperty, serviceData ) {
    return [
        {
            currentUIValue: serviceData.modelObjects[sourceNode]?.props ? serviceData.modelObjects[sourceNode].props[changeProperty]?.uiValues[0] : '',
            oldUIValue: serviceData.modelObjects[targetNode]?.props ? serviceData.modelObjects[targetNode].props[changeProperty]?.uiValues[0] : '',
            propDisplayName: serviceData.modelObjects[sourceNode]?.modelType?.propertyDescriptorsMap[changeProperty].displayName,
            propInternalName: changeProperty
        }
    ];
}

/**
 * Get Property info for objects
 * @param {string} changedObjects change property to compare ex. bl_formula
 * @param {string} propDisplayName serviceData containing source and target
 * @returns {Object} object of property changed
 */
function getPropertyInfoForManualAssignments( changedObjects, propDisplayName ) {
    let currentUIValue = changedObjects.map( object => object.props.object_string.uiValues[0] ).join( ', ' );
    return [ {
        currentUIValue,
        oldUIValue: null,
        propDisplayName
    } ];
}

/**
 *Load change summary information of given change notice revision item
 * @param {Object} cspContext change summary
 * @param {Object} configData configured data to show in tile
 * @returns {promise} promise
 */
export function loadChangeSummaryDataForPV( cspContext, configData ) {
    const epTaskPageContext = appCtxSvc.getCtx( 'epTaskPageContext' );
    propertyPolicySvc.register( {
        types: [ {
            name: epBvrConstants.IMAN_ITEM_BOP_LINE,
            properties: [ {
                name: epBvrConstants.BL_PARENT
            } ]
        } ]
    } );
    let srcObj = {
        tagName: epLoadConstants.SOURCE_OBJECT,
        attributeName: epLoadConstants.OBJECT_UID,
        attributeValue: epTaskPageContext.productStructure.uid
    };
    let targetObj = {
        tagName: epLoadConstants.TARGET_OBJECT,
        attributeName: epLoadConstants.OBJECT_UID,
        attributeValue: epTaskPageContext.loadedObject.uid
    };
    let addLoadParams = [];
    addLoadParams.push( srcObj );
    addLoadParams.push( targetObj );

    const loadTypeInputs = epLoadInputHelper.getLoadTypeInputs( epLoadConstants.EP_CHANGE_SUMMARY_PV, '', [ epBvrConstants.BL_PARENT ], '', addLoadParams );
    return epLoadService.loadObject( loadTypeInputs, false ).then( async response => {
        if ( response.relatedObjectsMap ) {
            let result = await getProcessedChangeSummaryResponse( response, configData, true );

            let changeSummaryProcessedResponse = getParentChildTilesMap( result.changeSummaries, { ...cspContext.impactedNodesDueToParts }, {}, true );
            dataMgmtService.getProperties( Object.keys( changeSummaryProcessedResponse.impactedNodesDueToPVs ), [ epBvrConstants.MFG_ALL_MATERIAL ] );
            //merge result of impacted nodes of part and PV
            const impactedNodesDueToPartsAndPVs = getImpactedNodesDueToPartAndPVs( { ...changeSummaryProcessedResponse } );

            // update operation status
            const revisedBOPNodesUids = response.loadedObjectsMap?.revisedOperation ? response.loadedObjectsMap.revisedOperation.map( op => op.uid ) : [];
            for ( let key in impactedNodesDueToPartsAndPVs ) {
                impactedNodesDueToPartsAndPVs[key].impactStatus = getOperationImpactStatus( impactedNodesDueToPartsAndPVs, key, revisedBOPNodesUids?.includes( key ) );
            }

            //update the count for indication icons
            updateIndicationIconsCount( impactedNodesDueToPartsAndPVs, [], true );

            const parentChildTilesMap = {
                impactedBOPNodes: Object.values( impactedNodesDueToPartsAndPVs ) || [],
                impactedNodesDueToPVs: changeSummaryProcessedResponse.impactedNodesDueToPVs,
                isLoadingComplete: true
            };
            updateScopeUids( cspContext, Object.keys( impactedNodesDueToPartsAndPVs ) );
            mfeViewModelUtils.mergeValueInAtomicData( cspContext, parentChildTilesMap );
            return parentChildTilesMap;
        }
    } );
}

/**
 * Merge CSP Tiles of impacted parts and pvs
 * @param {Object} changeSummaryProcessedResponse change summary response
 * @returns {Object} impactedNodesDueToPartsAndPVs
 */
function getImpactedNodesDueToPartAndPVs( changeSummaryProcessedResponse ) {
    let impactedNodesDueToPartsAndPVs = {};

    const impactedNodesDueToParts = _.cloneDeep( changeSummaryProcessedResponse.impactedNodesDueToParts );
    const impactedNodesDueToPVs = _.cloneDeep( changeSummaryProcessedResponse.impactedNodesDueToPVs );
    let impactedNodesKeys = new Set( [ ...Object.keys( impactedNodesDueToParts ), ...Object.keys( impactedNodesDueToPVs ) ] );
    impactedNodesKeys.forEach( key => {
        impactedNodesDueToPartsAndPVs[key] = {
            CSPTileObjects: []
        };
        if ( impactedNodesDueToParts[key] ) {
            impactedNodesDueToPartsAndPVs[key] = { ...impactedNodesDueToParts[key] };
        }
        if ( impactedNodesDueToPVs[key] ) {
            if ( impactedNodesDueToPartsAndPVs[key].CSPTileObjects.length === 0 ) {
                impactedNodesDueToPartsAndPVs[key] = impactedNodesDueToPVs[key];
            } else {
                impactedNodesDueToPVs[key].CSPTileObjects.forEach( tile => {
                    let findExistingTile = CSPTile => CSPTile.vmo.uid === tile.vmo.uid;
                    let indexOfExistingTile = impactedNodesDueToPartsAndPVs[key].CSPTileObjects.findIndex( findExistingTile );
                    if ( indexOfExistingTile === -1 ) {
                        impactedNodesDueToPartsAndPVs[key].CSPTileObjects.push( Object.assign( {}, tile ) );
                    }
                } );
            }
        }
    } );
    return impactedNodesDueToPartsAndPVs;
}

/**
 * Updates indication chip count for impacted and newly added nodes
 * @param {Object} impactedNodesDueToPartsAndPVs impacted nodes due to parts and pvs
 * @param {Array} newlyAddedParts - array of newly added parts
 * @param {Boolean} isForPV - whether called for PV load indications (true/false)
 */
function updateIndicationIconsCount( impactedNodesDueToPartsAndPVs, newlyAddedParts = [], isForPV = false ) {
    const epTaskPageContext = appCtxSvc.getCtx( 'epTaskPageContext' );

    const impactedAndNewlyAssignedNodesInCSP = epObjectPropertyCacheService.getProperty( epTaskPageContext.loadedObject.uid, 'impactedAndNewlyAssignedNodesInCSP' );
    let impactedNodesCount = 0;
    let newlyAddedPartsCount = 0;
    if ( isForPV ) {
        newlyAddedPartsCount = impactedAndNewlyAssignedNodesInCSP && impactedAndNewlyAssignedNodesInCSP.newlyAddedPartsCount ? impactedAndNewlyAssignedNodesInCSP.newlyAddedPartsCount : 0;
    }
    newlyAddedParts.length > 0 && newlyAddedParts.forEach( item => {
        item.parentBomLineIds && item.parentBomLineIds.length === 0 && ++newlyAddedPartsCount;
    } );
    Object.values( impactedNodesDueToPartsAndPVs ).forEach( node => {
        node.isVisible && node.CSPTileObjects.forEach( ( tile ) => {
            tile.impactStatus === epChangeTypeConstants.EP_IMPACTED_TEXT && ++impactedNodesCount;
        } );
    } );
    epObjectPropertyCacheService.setProperty( epTaskPageContext.loadedObject.uid, 'impactedAndNewlyAssignedNodesInCSP', { impactedNodesCount: impactedNodesCount, newlyAddedPartsCount: newlyAddedPartsCount } );
}

/**
 *Get delimiter key
 @return {String} delimeter key
 */
function getDelimiterKey() {
    return '##';
}

/**
 * Update mismatch counts for Allocation indication togleViewModel
 * @param {Object} misMatchCountDetails count
 */
function updateMismatchCountIntoChips( misMatchCountDetails ) {
    const epTaskPageContext = appCtxSvc.getCtx( 'epTaskPageContext' );
    epObjectPropertyCacheService.setProperty( epTaskPageContext.loadedObject.uid, MISMATCHED_ALLOCATION, misMatchCountDetails );
}

/**
 * Ignore all changes
 * @param {string} commandContext commandContext
 */
function epIgnoreAll( commandContext ) {
    registerReloadForAccountabilityMismatch();
    const tilesToUpdate = [];
    const tileContext = commandContext.tileContext;
    const tileParetBOMLineId = commandContext.parentObject.uid;

    const impactedObject = cdm.getObject( commandContext.sectionId );
    const impactedObjectUids = [ commandContext.sectionId ];

    const saveInputWriter = saveInputWriterService.get();
    saveInputWriter.clearImpactIndications( tileParetBOMLineId, impactedObjectUids );

    if ( commandContext.CSPTileObjects?.length > 0 ) {
        commandContext.CSPTileObjects.forEach( tile => {
            if ( !tile.isHandle ) {
                tilesToUpdate.push( tile.occurrenceUid );
            }
        } );
    }

    return epSaveService.saveChanges( saveInputWriter, false, [ impactedObject ] ).then( ( response ) => {
        if ( response.ServiceData ) {
            mfeViewModelUtils.mergeValueInAtomicData( tileContext, { tilesToUpdate, updatedStatus: 'Ignored' } );
            mfeViewModelUtils.mergeValueInAtomicData( commandContext.cspContext, { showConfirmationCSPRefresh: false } );
        }
        epReloadService.unregisterReloadInput( ALLOCATION_INDICATION_RELOAD );
    } );
}

/**
 * Restore all changes
 * @param {string} commandContext commandContext
 */
export function epRestoreAllForProductBopPlantBopCompare( commandContext ) {
    registerReloadForAccountabilityMismatch();
    const tilesToUpdate = [];
    const tileContext = commandContext.tileContext;

    const impactedObject = cdm.getObject( commandContext.sectionId );
    const impactHandledUids = [ commandContext.sectionId ];

    if ( commandContext.CSPTileObjects?.length > 0 ) {
        commandContext.CSPTileObjects.forEach( tile => {
            if ( tile.isHandle ) {
                tilesToUpdate.push( tile.occurrenceUid );
            }
        } );
    }

    const saveInputWriter = saveInputWriterService.get();
    saveInputWriter.restoreImpactIndications( impactHandledUids );
    return epSaveService.saveChanges( saveInputWriter, false, [ impactedObject ] ).then( ( response ) => {
        if ( response.saveResults[0]?.saveResultObject?.uid === commandContext.sectionId ) {
            mfeViewModelUtils.mergeValueInAtomicData( tileContext, { tilesToUpdate, updatedStatus: 'Restored' } );
            mfeViewModelUtils.mergeValueInAtomicData( commandContext.cspContext, { showConfirmationCSPRefresh: false } );
        }
        epReloadService.unregisterReloadInput( ALLOCATION_INDICATION_RELOAD );
    } );
}

/**
 * clear product-bop plant-bop compare panel data
 * This function deletes the operation from Plant BOP using CSP "Remove" command
 * @param {string} commandContext commandContext
 */
export function epRemoveOperationFromPlantBOPCSP( commandContext ) {
    registerReloadForAccountabilityMismatch();
    const tilesToUpdate = [ commandContext.occurrenceUid ];
    const tileContext = commandContext.tileContext;
    const misMatchCountDetails = commandContext.cspContext?.misMatchCountDetails;
    return epDeleteService.deleteObjects( commandContext.vmo, null, null, 'CommonExpand', '', [
        {
            tagName: 'expandType',
            attributeName: 'type',
            attributeValue: 'ExpandProcessDetailedPlanning'
        },
        {
            tagName: 'expandInfo',
            attributeName: 'level',
            attributeValue: 'CHILDREN'
        }
    ] ).then( () => {
        const updatedTileContext = {
            tilesToUpdate,
            updatedStatus: 'Removed'
        };
        mfeViewModelUtils.mergeValueInAtomicData( tileContext, updatedTileContext );
        if ( misMatchCountDetails ) {
            misMatchCountDetails.missingInSrc--;
            updateMismatchCountIntoChips( misMatchCountDetails );
        }
        epReloadService.unregisterReloadInput( ALLOCATION_INDICATION_RELOAD );
    } );
}
/**
 * clear product-bop plant-bop compare panel data
 * @param {string} commandContext commandContext
 */
function clearProductBopPlantBopCompareData( cspContext ) {
    let misMatchCountDetails = {
        partialMismatchCount: 0,
        newAdditionsCount: 0,
        missingInSrc: 0
    };
    const contextObject = {
        missingInTargetOperations: [],
        nodesToShowInCSPFilter: [],
        impactedBOPNodes: [],
        misMatchCountDetails,
        isLoadingInProgress: false,
        isProductBopCompareLoadingComplete: false
    };
    mfeViewModelUtils.mergeValueInAtomicData( cspContext, contextObject );
    updateMismatchCountIntoChips( misMatchCountDetails );
}

/**
 * Search in newly added operations
 * @param {string} commandContext commandContext
 */
function searchInNewlyAddedOperations( value, cspContext ) {
    const missingInTargetOperations = cspContext.missingInTargetOperations;
    const filteredAddedOperationsTiles = {
        CSPTileObjects : []
    };
    const filteredMissingInTargetOperations = {
        CSPTileObjects: []
    };
    if ( missingInTargetOperations?.CSPTileObjects && missingInTargetOperations.CSPTileObjects.length > 0 ) {
        missingInTargetOperations.CSPTileObjects.forEach( tile => {
            let parent = cdm.getObject( tile.parent )?.props?.object_string?.uiValues[0];
            if ( parent ) {
                if ( value && parent.toLocaleUpperCase().includes( value.toLocaleUpperCase() ) ) {
                    tile.isVisible = true;
                    filteredMissingInTargetOperations.CSPTileObjects.push( tile );
                } else {
                    tile.isVisible = !value;
                }
            }
        } );
    }
    if( !value ) {
        filteredMissingInTargetOperations.CSPTileObjects = [];
        filteredAddedOperationsTiles.CSPTileObjects = [];
    }else{
        filteredAddedOperationsTiles.CSPTileObjects = filteredMissingInTargetOperations.CSPTileObjects.slice( 0, 100 );
    }

    mfeViewModelUtils.mergeValueInAtomicData( cspContext, { missingInTargetOperations, filteredMissingInTargetOperations, filteredAddedOperationsTiles, pageIndexForFilteredMissingInTargetOperations: 1 } );
}

/**
 * Search in newly added operations
 * @param {Object} response server response
 */
function getPlantBopOperationsForPartOrResource( response ) {
    let plantBopOperationsForPart = {};
    Object.keys( response.relatedObjectsMap ).forEach( uid => {
        const changeSummaryDetails = response.relatedObjectsMap[uid].additionalPropertiesMap2;
        if ( changeSummaryDetails.status ) {
            const changedAssignmentUid = uid;
            const changeSummaryDetails = response.relatedObjectsMap[uid].additionalPropertiesMap2;
            const changedAssignment = cdm.getObject( changedAssignmentUid );
            const status = changeSummaryDetails.status[0];

            let modelType;
            if ( changedAssignment ) {
                if ( changedAssignment.modelType?.typeHierarchyArray?.includes( epBvrConstants.MFG_BVR_PART ) ) {
                    modelType = epBvrConstants.MFG_BVR_PART;
                } else if ( changedAssignment.modelType?.typeHierarchyArray?.includes( epBvrConstants.MFG_BVR_RESOURCE ) ) {
                    modelType = epBvrConstants.MFG_BVR_RESOURCE;
                }
            }

            if ( status && status === '4' && modelType ) {
                if ( changeSummaryDetails.sourceParentLines ) {
                    const productBopOperation = changeSummaryDetails.sourceParentLines[0];
                    const relationType = changeSummaryDetails.RelationTypes[0];
                    const targetPlantBopOperations = getTargetBomlineOfOperation( response.relatedObjectsMap, productBopOperation );
                    targetPlantBopOperations.forEach( plantBopOperation => {
                        const plantBopOperationWithChangeUid = plantBopOperation + '##' + relationType;
                        if ( !plantBopOperationsForPart[plantBopOperationWithChangeUid] ) {
                            plantBopOperationsForPart[plantBopOperationWithChangeUid] = {
                                additionalPropertiesMap2: {
                                    plantBopOperation,
                                    productBopOperation,
                                    relationType,
                                    modelType,
                                    changedAssignmentUids: [ changedAssignmentUid ],
                                    changedAssignments: [ changedAssignment ],
                                    status: [ '4' ]
                                }
                            };
                        } else {
                            plantBopOperationsForPart[plantBopOperationWithChangeUid].additionalPropertiesMap2.changedAssignmentUids.push( changedAssignmentUid );
                            plantBopOperationsForPart[plantBopOperationWithChangeUid].additionalPropertiesMap2.changedAssignments.push( changedAssignment );
                        }
                    } );
                }
            }
        }
    } );
    return plantBopOperationsForPart;
}

/**
 *
 * @param {Object} relatedObjectsMap relatedtObjectsMap
 * @param {string} operationId Operation Id
 * @returns
 */
function getTargetBomlineOfOperation( relatedObjectsMap, operationId ) {
    let targetBomLineIds = [];
    for ( const key in relatedObjectsMap ) {
        if ( relatedObjectsMap.hasOwnProperty( key ) && key === operationId ) {
            targetBomLineIds = relatedObjectsMap[key].additionalPropertiesMap2?.targetBomLineIds || [];
            break;
        }
    }
    return targetBomLineIds;
}

/**
 * @param {Object} cspContext csp context
 * @param {Object} selectedObjects unassigned parts
 */
function setLastImpactedPartRemoved( cspContext, selectedObjects ) {
    const impactedBOPNodes = cspContext.impactedBOPNodes;
    if ( impactedBOPNodes.length > 0 ) {
        const impactStatusesToConsider = [
            epChangeTypeConstants.EP_IMPACTED_TEXT,
            epChangeTypeConstants.EP_REVISED_AND_IMPACTED_TEXT,
            epChangeTypeConstants.EP_MISSING_IN_SRC_TEXT,
            epChangeTypeConstants.EP_REVISED_AND_MIS_TEXT
        ];
        const impactedAndMISPartUids = [];
        const scopeObject = appCtxSvc.getCtx( 'epTaskPageContext' ).loadedObject;
        const scopeObjectItemRev = scopeObject.props.bl_revision.dbValues[0];
        impactedBOPNodes.forEach( node => {
            let partItemRevIds = node.CSPTileObjects.filter( tile => impactStatusesToConsider.includes( tile.impactStatus ) && tile.vmo.uid !== scopeObjectItemRev ).map( part => part.vmo.uid );
            impactedAndMISPartUids.push( ...partItemRevIds );
        } );
        if ( impactedAndMISPartUids.length > 0 ) {
            const unassignedPartUids = selectedObjects.map( object => object.props.bl_revision.dbValue );
            unassignedPartUids.forEach( partuid => {
                var index = impactedAndMISPartUids.indexOf( partuid );
                if ( index > -1 ) {
                    impactedAndMISPartUids.splice( index, 1 );
                }
            } );
            const isImpactedDueToPMI = epObjectPropertyCacheService.getProperty( scopeObject.uid, 'ImpactedChangePMI' );
            if ( impactedAndMISPartUids.length === 0 && isImpactedDueToPMI === '' ) {
                eventBus.publish( 'epObjectPropertyCache.ChangeImpactedIndicationUpdated' );
            }
        }
    }
}

/**
 * @param {Object} commandContext commandContext
 * @param {Object} missingInTilesToRemove missing in tiles object
 */
export async function epUnassignAssignmentsCSPAction( commandContext, missingInTilesToRemove ) {
    registerReloadForAccountabilityMismatch();
    let relatedObjects = [];
    const tileContext = commandContext.tileContext;
    let targetPlantBopOperation = [];
    let partsToRemove = [];
    let resourcesToRemove = [];

    let updatedTileContext = {
        tilesToUpdate: [],
        updatedStatus: 'Removed'
    };

    if ( missingInTilesToRemove?.tilesToRemove.length > 0 ) {
        const { tilesToRemove, vmo, plantBopOperation } = missingInTilesToRemove;
        updatedTileContext.tilesToUpdate = tilesToRemove.map( tile => tile.occurrenceUid );
        tilesToRemove.forEach( tile => {
            if ( tile.assignmentType === epBvrConstants.MFG_BVR_PART ) {
                partsToRemove.push( tile.sourceUid );
            } else {
                resourcesToRemove.push( tile.sourceUid );
            }
        } );
        relatedObjects = [ vmo, ...cdm.getObjects( [ ...resourcesToRemove, ...partsToRemove ] ) ];
        targetPlantBopOperation.push( plantBopOperation );
    } else {
        const { plantBopOperation, vmo, sourceUid, occurrenceUid } = commandContext;
        partsToRemove = [ sourceUid ];
        updatedTileContext.tilesToUpdate = [ occurrenceUid ];
        relatedObjects = [ vmo, cdm.getObject( sourceUid ) ];
        targetPlantBopOperation.push( plantBopOperation );
    }

    const saveInputWriter = saveInputWriterService.get();
    saveInputWriter.addRemoveOrAddObjects( 'Remove', targetPlantBopOperation, partsToRemove, 'AssignedParts' );
    saveInputWriter.addRemoveOrAddObjects( 'Remove', targetPlantBopOperation, resourcesToRemove, 'AssignedTools' );

    return epSaveService.saveChanges( saveInputWriter, true, relatedObjects ).then( ( response ) => {
        if ( !missingInTilesToRemove ) {
            mfeViewModelUtils.mergeValueInAtomicData( tileContext, updatedTileContext );
        }
        epReloadService.unregisterReloadInput( ALLOCATION_INDICATION_RELOAD );
        return response;
    } );
}

/**
 * register reload for Accountability Mismatch
 */
function registerReloadForAccountabilityMismatch() {
    const epTaskPageContext = appCtxSvc.getCtx( 'epTaskPageContext' );
    epAllocationIndicationService.registerReload( 'ProductBopPlantBop', epTaskPageContext.loadedObject.uid, epTaskPageContext.functionalPlan.uid, epTaskPageContext.processStructure.uid );
}

/**
 * @param {Object} contextData subtile data
 */
function updateSelectionInTrees( contextData ) {
    const selectedVMOInProductBOP = cdm.getObject( contextData.productBopOperation );
    const selectedVMOInPlantBOP = cdm.getObject( contextData.plantBopOperation );

    eventBus.publish( 'ep.updateSelectionInTrees', { selectedVMOInProductBOP: selectedVMOInProductBOP, selectedVMOInPlantBOP: selectedVMOInPlantBOP, contextData: contextData } );
}

/**
 * This function loads the set of added operations based on next or previous action
 * @param {Object} currentCspContext cspContext
 * @param {String} nextOrPrev next / previous action
 */
export function epLoadNextOrPreviousPageForMissingInTargetOps( currentCspContext, nextOrPrev ) {
    const cspContext = { ...currentCspContext };
    const addedOperationsTiles = {
        CSPTileObjects: []
    };
    const filteredAddedOperationsTiles = {
        CSPTileObjects: []
    };
    let startIndexForMissingInTargetOps = 0;
    let endIndexForMissingInTargetOps = 0;
    let pageIndexForMissingInTargetOperations = 0;
    let pageIndexForFilteredMissingInTargetOperations = 0;
    let updatedCspContext = {};
    if( cspContext.filteredMissingInTargetOperations && cspContext.filteredMissingInTargetOperations.CSPTileObjects.length > 0 ) {
        if( nextOrPrev === 'next' && cspContext.pageIndexForFilteredMissingInTargetOperations < cspContext.filteredMissingInTargetOperations.CSPTileObjects.length / 100 ) {
            startIndexForMissingInTargetOps = 100 * cspContext.pageIndexForFilteredMissingInTargetOperations;
            endIndexForMissingInTargetOps = startIndexForMissingInTargetOps + 100;
            pageIndexForFilteredMissingInTargetOperations = cspContext.pageIndexForFilteredMissingInTargetOperations + 1;
        }else if( nextOrPrev === 'previous' && cspContext.pageIndexForFilteredMissingInTargetOperations > 1 ) {
            pageIndexForFilteredMissingInTargetOperations = cspContext.pageIndexForFilteredMissingInTargetOperations - 1;
            startIndexForMissingInTargetOps = 100 * pageIndexForFilteredMissingInTargetOperations - 100;
            endIndexForMissingInTargetOps = 100 * pageIndexForFilteredMissingInTargetOperations;
        }

        filteredAddedOperationsTiles.CSPTileObjects = cspContext.filteredMissingInTargetOperations.CSPTileObjects.slice( startIndexForMissingInTargetOps, endIndexForMissingInTargetOps );
        updatedCspContext = {
            filteredAddedOperationsTiles,
            pageIndexForFilteredMissingInTargetOperations
        };
    }else{
        if( nextOrPrev === 'next' && cspContext.pageIndexForMissingInTargetOperations < cspContext.missingInTargetOperations.CSPTileObjects.length / 100 ) {
            startIndexForMissingInTargetOps = 100 * cspContext.pageIndexForMissingInTargetOperations;
            endIndexForMissingInTargetOps = startIndexForMissingInTargetOps + 100;
            pageIndexForMissingInTargetOperations = cspContext.pageIndexForMissingInTargetOperations + 1;
        }else if( nextOrPrev === 'previous' && cspContext.pageIndexForMissingInTargetOperations > 1 ) {
            pageIndexForMissingInTargetOperations = cspContext.pageIndexForMissingInTargetOperations - 1;
            startIndexForMissingInTargetOps = 100 * pageIndexForMissingInTargetOperations - 100;
            endIndexForMissingInTargetOps = 100 * pageIndexForMissingInTargetOperations;
        }

        addedOperationsTiles.CSPTileObjects = cspContext.missingInTargetOperations.CSPTileObjects.slice( startIndexForMissingInTargetOps, endIndexForMissingInTargetOps );
        updatedCspContext = {
            addedOperationsTiles,
            pageIndexForMissingInTargetOperations
        };
    }

    mfeViewModelUtils.mergeValueInAtomicData( cspContext, updatedCspContext );
}

let exports;
export default exports = {
    loadChangeSummaryData,
    loadScopeList,
    updateFilterInCSP,
    epPartsClearImpactIndicationForSingleSubtile,
    epPartsClearImpactIndicationForAllSubtiles,
    epUnassignPartsFromOperationUsingCSP,
    restoreImpactIndication,
    getAccountabilityMissmatchForProductBopPlantBop,
    loadChangeSummaryDataForPV,
    epPropagateChange,
    updateProductBopPlantBopCompareTiles,
    epPropagateAllChanges,
    clearProductBopPlantBopCompareData,
    epIgnoreAll,
    epRestoreAllForProductBopPlantBopCompare,
    searchInNewlyAddedOperations,
    epRemoveOperationFromPlantBOPCSP,
    setLastImpactedPartRemoved,
    epUnassignAssignmentsCSPAction,
    reloadAccountabilityCheckMismatch,
    updateSelectionInTrees,
    epLoadNextOrPreviousPageForMissingInTargetOps

};
