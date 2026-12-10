// Copyright (c) 2022 Siemens
/**
 * @module js/mbmChangeSummaryService
 */
import _ from 'lodash';
import soaSvc from 'soa/kernel/soaService';
import cdm from 'soa/kernel/clientDataModel';
import dataMgmtService from 'soa/dataManagementService';
import mbmRemoveSvc from 'js/mbmRemoveService';
import awPromiseSvc from 'js/awPromiseService';
import tileInstance from 'js/epChangeSummaryTileInstance';
import mbmUtils from 'js/mbmUtils';

/**
  * number of level to in show in breadcrumb of sub tile
  */
const BREADCRUMB_LEVEL = 2;
const MISMATCHE_STATUSES = [ '2', '6', '58' ];
const ALIGNED_STATUSES = [ '4', '5', '53', '57' ];
const MISSING_WITH_SUBPARTS_STATUS = 83;
const UNASSIGNED_STATUSES = [ '3', '56' ];
const PART_NOT_ASSIGNED_MESSAGE_STATUS = [ '3', '51', '52', '53', '54', '56' ];
const PARTIALLY_ASSIGNED_BY_CHILDREN_STATUS = [ '51', '57' ];

/**
 *
 * @param {Object} contextInfos contextInfos
 * @returns {Object} evaluated object
 */
function evaluatePropagateChanges( contextInfos ) {
    let evalObject = {
        objectsToPropagate:[]
    };
    _.forEach( contextInfos, function( contextInfo ) {
        if ( !evalObject.hasOverAssigned && ( contextInfo.compareStatus === '6' ||  contextInfo.compareStatus === '104' ) ) {
            evalObject.hasOverAssigned = true;
            evalObject.hasOutScopeAssigned = evalObject.hasOutScopeAssigned ? true : contextInfo.compareStatus === '104';
        }
        evalObject.objectsToPropagate.push( contextInfo.uid );
    } );

    return evalObject;
}

/**
 *
 * @param {Object} data data
 */
function removeEvaluatedObject( data ) {
    delete data.evaluatedObj;
}


/**
 * @param{String} viewToReact viewToReact
 * @param {Object} mbmContext mbmContext
 * @param {Object} contextInfos contextInfos
 * @returns {Promise} promise
 */
function performRemoveChanges( viewToReact, mbmContext, contextInfos, taskBarContext, asyncMode ) {
    let deferred = awPromiseSvc.instance.defer();
    let objectUids = contextInfos.map( function( contextInfo ) {
        return contextInfo.uid;
    } );

    if ( objectUids && objectUids.length > 0 ) {
        dataMgmtService.loadObjects( objectUids ).then( function() {
            let loadedObjs = cdm.getObjects( objectUids );
            if ( loadedObjs && loadedObjs.length > 0 ) {
                let async = asyncMode === 'true';
                mbmRemoveSvc.removeElements( viewToReact, mbmContext, loadedObjs, async, taskBarContext );
            }
        } );
    }
    deferred.resolve();
    return deferred.promise;
}

/**
 *
 * @param {Object} cspContext changeSummary object
 * @param {Object} eventData eventData
 */
function updateChangeSummaryOnSave( cspContext, eventData ) {
    let status = {
        equivalentElements:[]
    };

    let objectsToUpdate = eventData.source;
    if ( eventData.removedObjects ) {
        objectsToUpdate = _.union( objectsToUpdate, eventData.removedObjects );
    }
    status.equivalentElements = getEquivalentElementWithStatusFor( objectsToUpdate );
    let changeSummaries = mbmUtils.getContextValue( cspContext, 'changeSummaries' );
    if ( status.equivalentElements.length > 0 ) {
        _.forEach( changeSummaries, function( changeSummary ) {
            if ( changeSummary.subTilesInfo ) {
                updateSubTileInfo( changeSummary, changeSummary.changeType.type, status, false );
                updateMainTileStatus( changeSummary );
            }
        } );
    }

    let objToUpdate = mbmUtils.getValueToUpdate( changeSummaries, 'changeSummaries' );
    mbmUtils.updateValueToContext( cspContext, objToUpdate );
}


/**
 *Load change summary information of given change notice revision item
 @param {Object} cspContext change summary
 * @param {Object} changeNoticeRev change notice revidion item
 * @param {Object} configData configured data to show in tile
 * @returns {promise} promise
 */
function loadChangeSummaryData( cspContext, changeNoticeRev, configData ) {
    return soaSvc.postUnchecked( 'Internal-MultiBomManager-2020-05-MultiBOMChangeMgmt', 'getChangeSummary', getChangeSummarySoaInput( changeNoticeRev ) ).then( function( response ) {
        //check partial error if exists reject it
        if( response.ServiceData && response.ServiceData.partialErrors ) {
            throw soaSvc.createError( response.ServiceData );
        }else{
            let result = getProcessedChangeSummaryResponse( response, changeNoticeRev, configData );
            mbmUtils.updateValueToContext( cspContext, result );
            return result;
        }
    },
    function( error ) {
        throw soaSvc.createError( error );
    } );
}


/**
 * Update change record status of change summary tiles
 * @param {Object} cspContext Object of changeSummaryInfo
 * @param {Array} changeRecordsStatus array of changeRecordsStatus
 * @returns {Promise} promise
 */
function updateChangeRecordsStatus( cspContext, changeRecordsStatus ) {
    let promises = [];
    let changeSummaries = cspContext.getValue().changeSummaries;
    _.forEach( changeRecordsStatus, function( crStatus ) {
        let cr = crStatus.changeRecord;
        let status = crStatus.status;
        let changeSummary = getChangeSummaryInfoFor( changeSummaries, cr.childRev,  cr.occurrence );

        if ( changeSummary  ) {
            if ( !changeSummary.subTilesInfo ) {
                changeSummary.subTilesInfo = getSubTilesInfo( status, changeSummary.changeType.type, changeSummary.configData.actions.subTileActions, promises );
            }else{
                //update tile info
                updateSubTileInfo( changeSummary, changeSummary.changeType.type, status, true );
            }
            updateMainTileStatus( changeSummary );
        }
    } );

    Promise.all( promises  ).then( function() {
        tileInstance.sortTiles( changeSummaries, 'isHandle' );
        let objToUpdate = {
            changeSummaries:changeSummaries
        };
        mbmUtils.updateValueToContext( cspContext, objToUpdate );
    } );

    return  awPromiseSvc.instance.resolve( );
}

/**
 * Update isLoading flag in change summary
 * @param {Object} cspContext Object of changeSummaryInfo
 */
function updateContextValue( cspContext ) {
    let objToUpdate = {
        isLoadingComplete:true
    };
    mbmUtils.updateValueToContext( cspContext, objToUpdate );
}

/**
 * Get soa input for getChangeSummary
 * @param {Object} modelObject change notice item revision
 * @returns{Object} soa input object
 */
function getChangeSummarySoaInput( modelObject ) {
    return {
        changeNoticeRev:{
            uid: modelObject.uid,
            type: modelObject.type
        }
    };
}


/**
 * Get array of change summary information after processing response
 * @param {Object} response  object that to be processed
 * @param {Object} changeNoticeRev change notice revision
 * @param {Object} configData configData
 * @returns {Object}  change summary information
 **/
function getProcessedChangeSummaryResponse( response, changeNoticeRev, configData ) {
    let processedDataMap = {};
    let occLevelPropChangesMap = {}; // store parentId and array of  {childId, occProps}
    let changeNoticeInfo = getChangeNoticeInfo( changeNoticeRev );
    if ( response && response.output ) {
        _.forEach( response.output, function( changeInfo ) {
            let itemUid = changeInfo.itemRev.uid;
            let parentUid = changeInfo.parentItemRev.uid;
            let propertyInfo = changeInfo.properyInfo;
            let actionTypePropInfo = _.remove( propertyInfo, function( info ) {
                return info.propDisplayName  === 'actionType';
            } );
            let actionType = actionTypePropInfo.length > 0 ? actionTypePropInfo[0].currentUIValue : '';
            let changeType = getChangeTypeFromActionType( changeInfo.changeType, actionType );

            let occInfo = _.remove( propertyInfo, function( info ) {
                return info.propDisplayName  === 'occurrenceUid';
            } );

            let occUid = occInfo.length > 0 ? occInfo[0].currentUIValue : '';
            let key = getKey( itemUid, occUid );
            let changeSummaryInfo = processedDataMap[key];
            if ( !changeSummaryInfo ) {
                changeSummaryInfo = tileInstance.createTile( changeInfo.itemRev, changeInfo.parentItemRev, occUid );
                if ( changeSummaryInfo ) {
                    processedDataMap[key] = changeSummaryInfo;
                }else{
                    return true;
                }
            }
            let changedType = changeSummaryInfo.changeType;
            let changeProperty = changeSummaryInfo.changeProperty;
            if ( !changeProperty ) {
                changeProperty = {};
                changeSummaryInfo.changeProperty = changeProperty;
                changeProperty.showProperty = changeType === 'MBMBOM_Occurrence_Updated' || changeType === 'MBMBOM_Updated' || changeType === 'MBMBOM_Replaced';
                changeSummaryInfo.configData = configData;
            }
            if ( changeType === 'MBMBOM_Occurrence_Updated' ) {
                let occPropChangesInChild = occLevelPropChangesMap[parentUid];
                if ( !occPropChangesInChild ) {
                    occPropChangesInChild = [];
                    occLevelPropChangesMap[parentUid] = occPropChangesInChild;
                }
                let occLevelPropChange = getOccPropChangesInChild( changeInfo.itemRev, propertyInfo );
                occPropChangesInChild.push( occLevelPropChange );
                changeProperty.occProperty = changeInfo.properyInfo || null;

                if ( !changedType ) {
                    changedType = {
                        showType:true,
                        type: changeType,
                        intType:getIntChangetType( changeType )
                    };
                    changeSummaryInfo.changeType = changedType;
                }
            }else{
                if ( changeProperty.showProperty ) {
                    changeProperty.propertyInfo = propertyInfo;
                }
                changedType = {
                    showType:true,
                    type: changeType,
                    intType:getIntChangetType( changeType )
                };
                changeSummaryInfo.changeType = changedType;
            }
        } );

        // add all occ level prop change to parent
        _.forEach( processedDataMap, function( value ) {
            let uid = cdm.isValidObjectUid( value.vmo.uid ) ? value.vmo.uid : '';
            let parentUid = cdm.isValidObjectUid( value.parent.uid ) ? value.parent.uid : '';
            let occlevelProps = occLevelPropChangesMap[uid];
            if ( occlevelProps ) {
                let changeProperty = value.changeProperty;
                if ( !changeProperty ) {
                    changeProperty = {};
                    value.changeProperty = changeProperty;
                    changeProperty.showProperty = true;
                }
                changeProperty.childOccProperty = occlevelProps;
            }

            changeNoticeInfo.changeRecords.push( {
                childRev: uid,
                parentRev: parentUid,
                changeType:value.changeType.intType,
                occurrence:value.occurrenceUid
            } );
        } );
    }
    let changeSummaries =  Object.values( processedDataMap ) || [];

    return {
        changeSummaries: changeSummaries,
        changeNoticeInfo:changeNoticeInfo
    };
}

/**
 * Get int changeType for corresponding string change type
 * @param {String} changeType changeType
 * @return {Number} int value
 */
function getIntChangetType( changeType ) {
    if ( changeType === 'MBMBOM_Added' ) {
        return 0;
    }else if ( changeType === 'MBMBOM_Removed' ) {
        return 1;
    }else if ( changeType === 'MBMBOM_Updated' ) {
        return 2;
    }else if ( changeType === 'MBMBOM_Occurrence_Updated' ) {
        return 3;
    } else if( changeType === 'MBMBOM_Replaced' ) {
        return 4;
    }
    return -1;
}

/**
 * Populates change type of a tile based on change type and action type returned from server
 *
 * @param {String} changeType Type that indicates the change action that was performed
 * @param {String} actionType Indicates the exact change action that was performed
 * @return {String} changeType updated changeType
 */
function getChangeTypeFromActionType( changeType, actionType ) {
    if( changeType === 'MBMBOM_Occurrence_Updated' && actionType === 'REPLACED' ) {
        return 'MBMBOM_Replaced';
    }
    return changeType;
}

/**
 * get subtiles info of given change summary record
 *
 * @param {Object} cnRecordStatus indication status of changeSummery in ebom or mbom
 * @param {Object} changeType change type  tracked by change notice
 * @param {Object} subTileActions subTileActions
 * @param {Array} promises  promises
 * @return {Object} object of subTilesInfo
 */
function getSubTilesInfo( cnRecordStatus, changeType, subTileActions, promises ) {
    let subTilesInfo = null;
    if ( cnRecordStatus && cnRecordStatus.equivalentElements ) {
        let subTileContext = getSubTilesContext( cnRecordStatus.status, changeType );
        subTilesInfo = tileInstance.createSubTiles( subTileContext );
        let issuesFound = 0;
        _.forEach( cnRecordStatus.equivalentElements, function( equivalentElement, index ) {
            let values = equivalentElement.split( getDelimiterKey() );
            let breadCrumb = [];
            let equivUid = values[0];
            let compStatus = values[1];

            updateBreadCrumbInfo( breadCrumb, equivUid, BREADCRUMB_LEVEL, promises );

            let info = tileInstance.createSubTile( values[0], compStatus, breadCrumb, changeType, subTileContext, subTileActions );
            let isNotInScope = isSubTileNotInScope( compStatus );
            tileInstance.setSubTileDisable( info, isNotInScope );
            subTilesInfo.contextInfo.push( info  );
            if (  changeType === 'MBMBOM_Added' || changeType === 'MBMBOM_Updated' || changeType === 'MBMBOM_Occurrence_Updated' ||  changeType === 'MBMBOM_Replaced' ) {
                if ( !isSubTileHandled( changeType, isNotInScope, compStatus ) ) {
                    tileInstance.setSubTileHandle( info, false );
                    if ( !info.isDisable ) {
                        issuesFound++;
                    }
                }else{
                    tileInstance.setSubTileHandle( info, true );

                    if ( ALIGNED_STATUSES.indexOf( compStatus ) > -1 ) {
                        tileInstance.setSubTileAligned( info, true );
                    }
                }
                updateSubTileStatus( info, changeType );
            } else if ( changeType === 'MBMBOM_Removed' ) {
                tileInstance.setSubTileHandle( info, false );
                if ( !info.isDisable ) {
                    issuesFound++;
                }
            }
            dataMgmtService.loadObjects( [ values[0] ] ).then( function() {
                let loadedObj = cdm.getObject( values[0] );
                if ( loadedObj ) {
                    if ( cnRecordStatus.status === MISSING_WITH_SUBPARTS_STATUS ) {
                        info.displayName = loadedObj.props.object_string.uiValues[0];
                    }
                    info.tooltipDisplayName = loadedObj.props.awb0Archetype.uiValues[0];
                }
            } );
        } );
        subTilesInfo.hasMultipleIssue = issuesFound > 1;
        //update showSeparator
        _.forEach( subTilesInfo.contextInfo, function( contextInfo, index ) {
            contextInfo.showSeparator = index < subTilesInfo.contextInfo.length - 1;
        } );
    }
    tileInstance.updateSubTilesDisableStatus( subTilesInfo );
    return subTilesInfo;
}

/**
 *
 * @param {Object} changeSummary  changeSummary
 */
function updateMainTileStatus( changeSummary ) {
    let isHandle = true;
    let showIndication = false;

    if ( changeSummary.changeType.type === 'MBMBOM_Added' || changeSummary.changeType.type === 'MBMBOM_Updated' || changeSummary.changeType.type === 'MBMBOM_Occurrence_Updated' || changeSummary.changeType.type === 'MBMBOM_Replaced' ) {
        if ( changeSummary.subTilesInfo && changeSummary.subTilesInfo.contextInfo ) {
            let notHandleContextInfo =  _.find( changeSummary.subTilesInfo.contextInfo, function( contextInfo ) { return !contextInfo.isHandle; } );
            if ( notHandleContextInfo  ) {
                isHandle = false;
                showIndication = true;
            }else{
                isHandle = true;
                showIndication = false;
            }
        }else{
            isHandle = true;
            showIndication = false;
        }
    }else if ( changeSummary.changeType.type === 'MBMBOM_Removed' ) {
        if ( changeSummary.subTilesInfo && changeSummary.subTilesInfo.contextInfo && changeSummary.subTilesInfo.contextInfo.length > 0 ) {
            isHandle = false;
            showIndication = true;
        }else{
            isHandle = true;
            showIndication = false;
        }
    }
    isHandle = changeSummary.isDisable ? false : isHandle;
    tileInstance.setTileHandle( changeSummary, isHandle );
    changeSummary.showIndication = changeSummary.isDisable ? false : showIndication;
    updateIndication( changeSummary );
}

/**
 *
 * @param {Object} changeSummary changeSummary
 */
function updateIndication( changeSummary ) {
    if ( changeSummary && changeSummary.subTilesInfo &&  changeSummary.subTilesInfo.contextInfo && Array.isArray( changeSummary.subTilesInfo.contextInfo ) ) {
        let issueSubTiles = changeSummary.subTilesInfo.contextInfo.filter( function( ctxInfo ) {
            return !ctxInfo.isDisable && !ctxInfo.isHandle;
        } );
        let disableIndication = issueSubTiles.length === 0 ?  '_disable' : '';
        changeSummary.disableIndication = disableIndication;
    }
}
/**
 * update subtiles info of subTileInfo for given change record status
 *
 * @param {Object} tile tile info  in ebom or mbom context
 * @param {String} changeType changeType
 * @param {Object} cnRecordStatus change record status
 * @param {boolean} isFreshUpdate if true  subtile of changeType remove  from subtileInfo will not delete else delete
 */
function updateSubTileInfo( tile, changeType, cnRecordStatus, isFreshUpdate ) {
    let subTileInfo = tile.subTilesInfo;
    _.forEach( cnRecordStatus.equivalentElements, function( equivalentElement ) {
        let values = equivalentElement.split( getDelimiterKey() );
        if ( !isFreshUpdate && changeType === 'MBMBOM_Removed' ) {
            tileInstance.removeSubtile( tile, values[0] );
        }else{
            let info = _.find( subTileInfo.contextInfo, function( contextInfo ) {
                return contextInfo.uid === values[0];
            } );
            if ( info ) {
                let isNotInScope = isSubTileNotInScope( values[1] );
                tileInstance.setSubTileDisable( info, isNotInScope );

                let isHandle = isSubTileHandled( changeType, isNotInScope, values[1] );
                tileInstance.setSubTileHandle( info, isHandle );
                tileInstance.setSubTileAligned( info, ALIGNED_STATUSES.indexOf( values[1] ) > -1 );
                info.compareStatus = values[1];
                updateSubTileStatus( info, changeType );
            }
        }
    } );

    if ( changeType === 'MBMBOM_Removed' ) {
        let issueFound = _.filter( subTileInfo.contextInfo, function( contextInfo ) {
            return !contextInfo.isHandle && !contextInfo.isDisable && contextInfo.compareStatus !== '58';
        } );

        tileInstance.setSubTilesHasMultipleIssue( subTileInfo, issueFound.length > 1 );
    }else{
        let issueFound = _.filter( subTileInfo.contextInfo, function( contextInfo ) {
            return !contextInfo.isHandle && contextInfo.compareStatus !== '58';
        } );

        subTileInfo.hasMultipleIssue = issueFound.length > 1;
    }

    //update showSeparator
    _.forEach( subTileInfo.contextInfo, function( contextInfo, index ) {
        tileInstance.showSubTileSeparator( contextInfo, index < subTileInfo.contextInfo.length - 1 );
    } );
    tileInstance.updateSubTilesDisableStatus( subTileInfo );
}
/**
 *
 * @param {Object} subTileInfo subTileInfo
 * @param {String} changeType changeType
 */
function updateSubTileStatus( subTileInfo, changeType ) {
    if ( subTileInfo.isHandle && subTileInfo.isAligned ) {
        subTileInfo.subTileStatus = 'mbmPartAligned';
    }else if ( changeType === 'MBMBOM_Added' && subTileInfo.isHandle && subTileInfo.compareStatus === '82' ) {
        subTileInfo.subTileStatus = 'mbmAssignedByAncestor';
    }else if ( changeType === 'MBMBOM_Added' && !subTileInfo.isHandle && ( UNASSIGNED_STATUSES.indexOf( subTileInfo.compareStatus ) > -1 || PARTIALLY_ASSIGNED_BY_CHILDREN_STATUS.indexOf( subTileInfo.compareStatus ) > -1 ) ) {
        subTileInfo.subTileStatus = 'mbmNotAssigned';
    }else if ( ( changeType === 'MBMBOM_Updated' || changeType === 'MBMBOM_Occurrence_Updated' ) && subTileInfo.isHandle ) {
        if ( PART_NOT_ASSIGNED_MESSAGE_STATUS.indexOf( subTileInfo.compareStatus ) > -1 ) {
            subTileInfo.subTileStatus = 'mbmPartNotAssigned';
        }else if( subTileInfo.compareStatus === '82' ) {
            subTileInfo.subTileStatus = 'mbmAssignedByAncestor';
        }
    }
}

/**
 *Get subtiles context for given status
 * @param {Object} status change notice resord status
 * @param {String} changeType change type any of MBMBOM_Added,MBMBOM_Updated, MBMBOM_Removed, MBMBOM_Occurrence_Updated
 * @return {String} subtiles context
 */
function getSubTilesContext( status, changeType ) {
    if ( changeType === 'MBMBOM_Added' ) {
        return 'eBomContext';
    }else if ( changeType === 'MBMBOM_Updated' || changeType === 'MBMBOM_Occurrence_Updated' || changeType === 'MBMBOM_Replaced' ) {
        return 'eBomContext';
    }else if ( changeType === 'MBMBOM_Removed' ) {
        if ( status === MISSING_WITH_SUBPARTS_STATUS ) {
            return 'mBomContextSubParts';
        }
        return 'mBomContext';
    }

    return null;
}

/**
 *Update bread crumb info of object of given uid
 * @param {Array} breadCrumbs array of object
 * @param {String} uid uid of object
 * @param {*} level  number of parent level
 * @param {Array} promises promises
 */
function updateBreadCrumbInfo( breadCrumbs, uid, level, promises ) {
    let promise = dataMgmtService.loadObjects( [ uid ] ).then( function() {
        let loadedObj = cdm.getObject( uid );
        if ( loadedObj ) {
            breadCrumbs.push( {
                uid:uid,
                displayName:loadedObj.props.object_string.uiValues[0],
                showArrow: true
            } );
            let parentObj = loadedObj.props.awb0Parent;
            if ( parentObj && parentObj.dbValues[0] && breadCrumbs.length <= level  ) {
                updateBreadCrumbInfo( breadCrumbs, parentObj.dbValues[0], level, promises );
            }else{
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
    } );

    promises.push( promise );
}

/**
 *Get occurrence level property changes info
 * @param {Object} item revision item
 * @param {Object} propertyInfo occurrence level properties info
 * @returns {Object} object of occurrence level properies info
 */
function getOccPropChangesInChild( item, propertyInfo ) {
    return   {
        uid: item.uid,
        displayName: item.props.object_string.uiValues[0],
        propertyInfo: propertyInfo || null
    };
}

/**
 * Get changeNoticeInfo input property getAssignmentAndMismatchStatus  SOA
 * @param {Object} modelObject change notice
 * @return {Object} changeNoticeInfo
 */
function getChangeNoticeInfo( modelObject ) {
    return {
        changeNoticeRev:{
            uid: modelObject.uid,
            type: modelObject.type
        },
        changeRecords:[]
    };
}

/**
 *
 * @param {Array} recods recods
 * @returns {Array} equivalent uid
 */
function getEquivalentElementWithStatusFor( recods ) {
    let uidToStatus = [];
    _.forEach(  recods, function( record ) {
        let equivElement = record.hasOwnProperty( 'id' ) && record.hasOwnProperty( 'status' ) ? record.id + getDelimiterKey() + record.status : record;
        uidToStatus.push( equivElement );
    } );

    return uidToStatus;
}

/**
 *Get change summary info from changeRecordsStatus for given itemRev,  occUid
 * @param {Array} changeSummaries array of change summary info
 * @param {*} itemRev item uid of change summary info
 * @param {*} occUid occurrence uid of of change summary info
 * @returns {Object}  change summary info
 */
function getChangeSummaryInfoFor( changeSummaries, itemRev, occUid ) {
    return _.find( changeSummaries, function( cs ) {
        return cs.vmo.uid === itemRev  && cs.occurrenceUid === occUid;
    } );
}

/**
 *
 * @param {String} status status
 * @returns {boolean} true or false
 */
function isSubTileNotInScope( status ) {
    switch ( status ) {
        case '84':
        case '101':
        case '102':
        case '103':
        case '104':
        case '105':
        case '106':
        case 'OUT_OF_SCOPE':
            return true;
        default:
            return false;
    }
}
/**
 *Get key for given uid and parent uid
 * @param {String} uid uid of object
 * @param {String } occUid occurrence uid of object
 * @returns {String} key
 */
function getKey( uid, occUid ) {
    return uid + '_' + occUid;
}


/**
 *Get delimiter key
 @return {String} delimeter key
 */
function getDelimiterKey() {
    return '##';
}

/**
 * Returns true if the sub-tile need not be handled
 * @param {String} changeType Indicates the kind of action performed on the part
 * @param {boolean} isNotInScope Indicates if the change tile is associated with an unfocused scope
 * @param {String}} status The accountability check status
 * @returns {boolean} returns true if the subtile need is already handled/need not be handled, false if it needs user action
 */
let isSubTileHandled = function( changeType,  isNotInScope, status ) {
    if( changeType === 'MBMBOM_Updated' || changeType === 'MBMBOM_Occurrence_Updated' || changeType === 'MBMBOM_Replaced' ) {
        return UNASSIGNED_STATUSES.indexOf( status ) > -1  || PARTIALLY_ASSIGNED_BY_CHILDREN_STATUS.indexOf( status ) > -1  || !( MISMATCHE_STATUSES.indexOf( status ) > -1 || isNotInScope );
    } else if( changeType === 'MBMBOM_Added' ) {
        return !( UNASSIGNED_STATUSES.indexOf( status ) > -1 || PARTIALLY_ASSIGNED_BY_CHILDREN_STATUS.indexOf( status ) > -1  || isNotInScope );
    }

    return false;
};

export default  {
    loadChangeSummaryData,
    updateChangeRecordsStatus,
    performRemoveChanges,
    evaluatePropagateChanges,
    removeEvaluatedObject,
    updateChangeSummaryOnSave,
    updateContextValue
};

