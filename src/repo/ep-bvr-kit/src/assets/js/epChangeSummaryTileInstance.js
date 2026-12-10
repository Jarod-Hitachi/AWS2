// @<COPYRIGHT>@
// ==================================================
// Copyright 2021.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

import _ from 'lodash';
import eventBus from 'js/eventBus';
import cdm from 'soa/kernel/clientDataModel';
import viewModelObject from 'js/viewModelObjectService';
import mfeViewModelUtils from 'js/mfeViewModelUtils';

/**
 * @module js/epChangeSummaryTileInstance
 */

/**
 *
 * @param {Object} tile  tile
 * @param {Object} contextData contextData
 */
function  updateSubTileSelectionChange( tile, contextData, cspContext ) {
    let selectedObject = null;
    if ( tile && !tile.isDisable && tile.subTilesInfo && tile.subTilesInfo.contextInfo ) {
        tile.subTilesInfo.contextInfo.forEach( function( subTile ) {
            if ( !subTile.isDisable && subTile.uid === contextData.uid ) {
                if ( !subTile.isSelected ) {
                    subTile.isSelected = true;
                }
                selectedObject = subTile;
            }else  if ( !subTile.isDisable && subTile.isSelected ) {
                subTile.isSelected = false;
            }
        } );
        if ( cspContext && cspContext.objectToSyncFromTile && contextData?.uid ) {
            const objectToSync = {
                objectToSyncFromTile:{
                    syncObject :{ ...contextData }
                }
            };
            mfeViewModelUtils.mergeValueInAtomicData( cspContext, objectToSync );
        }
    }
    return selectedObject;
}


/**
 * @param {Object} tile  tile
 * */
function deleteSubTileInfo( tile ) {
    clearFromContext( tile,  [ 'subTilesInfo' ] );
    eventBus.publish( 'mbm.updateSubTileInfo' );
}

/**
 *
 * @param {Object} targetContext targetContext
 * @param {Array} propNames propNames
 * @param {String} contextKey contextKey
 */
function clearFromContext( targetContext, propNames, contextKey ) {
    if ( targetContext && propNames ) {
        let targetContextValue = targetContext.getValue();
        for( const propName of propNames ) {
            if ( contextKey ) {
                if ( targetContextValue[propName] ) {
                    delete  targetContextValue[propName][contextKey];
                }
            }else{
                delete targetContextValue[propName];
            }
        }
        targetContext.update( targetContextValue );
    }
}

/**
 *Create tile for given parameter
 * @param {Object} item item revision
 * @param {Object} parentItem  parent item revision
 * @param {String} occUid occurrenceUid of item
 * @returns {Object} tile
 */
function createTile( item, parentItem, occUid ) {
    let tile = null;
    if ( cdm.isValidObjectUid( item.uid ) ) {
        let vmo = viewModelObject.createViewModelObject( item, 'EDIT', null, null );
        tile = {
            vmo:vmo,
            parent:parentItem,
            occurrenceUid: occUid,
            isDisable:false,
            isHandle:false
        };
    }
    return tile;
}
/**
 * @param {String} context context
 * @returns {Object} subtiles info
 */
function createSubTiles( context ) {
    return {
        contextInfo:[],
        context: context,
        hasMultipleIssue:false,
        isDisable:false
    };
}

/**
 *Update subtiles disable status from from context info
 * @param {Object} subtiles tiles info
 */
function updateSubTilesDisableStatus( subtiles ) {
    if ( subtiles && subtiles.contextInfo && Array.isArray( subtiles.contextInfo ) ) {
        let disableCtx = subtiles.contextInfo.filter( function( ctxInfo ) {
            return ctxInfo.isDisable;
        } );
        subtiles.isDisable = disableCtx.length > 0;
    }
}

/**
 * @param {String} uid uid
 * @param {String} compareStatus compareStatus
 * @param {Array} breadCrumb breadCrumb
 * @param {String} changeType changeType
 * @param {String} context context
 * @param {Object} subtileActions subtileActions
 * @returns {Object} subtile info
 */
function createSubTile( uid, compareStatus, breadCrumb, changeType, context, subtileActions ) {
    let subTile = {
        uid: uid,
        compareStatus : compareStatus,
        breadCrumb:breadCrumb,
        changeType: changeType,
        context: context,
        isAligned:false,
        isDisable:false,
        isHandle:false
    };
    subTile.onClickSubTile = function() {
        if ( !subTile.isDisable ) {
            eventBus.publish( 'ep.subTileClickEvent', { contextData:subTile } );
        }
    };

    subTile.onClickSubTileAction = function() {
        if( subTile && !subTile.isHandle && !subTile.isDisable && subtileActions && subtileActions[changeType] ) {
            eventBus.publish( subtileActions[changeType].eventName, { contextData: subTile } );
        }
    };
    return subTile;
}

/**
 * Sort tiles based on given property name
 * @param {Array} tiles tiles
 * @param {String} sortPropName
 */
function sortTiles( tiles, sortPropName ) {
    if ( Array.isArray( tiles ) && sortPropName ) {
        tiles.sort( function( tile1, tile2 ) {
            if( tile1[sortPropName] && !tile2[sortPropName] ) {
                return 1;
            } else if ( !tile1[sortPropName] && tile2[sortPropName] ) {
                return -1;
            }
            return 0;
        } );
    }
}

/**
 * @param {Object} tile
 * @param {boolean} isHandle if true tile is handle otherwise not
 */
function setTileHandle( tile, isHandle ) {
    tile.isHandle = isHandle;
}

/**
 * @param {Object} subTile subTile
 * @param {boolean} isHandle if true tile is handle otherwise not
 */
function setSubTileHandle( subTile, isHandle ) {
    subTile.isHandle = isHandle;
}

/**
 *
 * @param {Object} tile tile
 * @param {boolean} isDisable if true tile is disable otherwise enable
 */
function setTileDisable( tile, isDisable ) {
    tile.isDisable = isDisable;
}
/**
 *
 * @param {Object} subTile
 * @param {boolean} isDisable if true subtile is disable otherwise enable
 */
function setSubTileDisable( subTile, isDisable ) {
    subTile.isDisable = isDisable;
}

/**
 *
 * @param {Object} subTile subTile
 * @param {boolean} isAligned if true subtile is aligned otherwise not
 */
function setSubTileAligned( subTile, isAligned ) {
    subTile.isAligned = isAligned;
}
/**
 *
 * @param {Object} tile tile info
 * @param {Strin} subTileUid sub tile uid
 */
function removeSubtile( tile, subTileUid ) {
    if ( tile && subTileUid && tile.subTilesInfo && tile.subTilesInfo.contextInfo ) {
        _.remove( tile.subTilesInfo.contextInfo, function( contextInfo ) {
            return contextInfo.uid === subTileUid;
        } );

        let length = tile.subTilesInfo.contextInfo.length;
        if ( length === 0 ) {
            delete tile.subTilesInfo;
        }else{
            setSubTilesHasMultipleIssue( tile.subTilesInfo, length > 1 );
        }
    }
}

/**
 *
 * @param {Object} tile tile
 */
function removeSubtiles( tile ) {
    if ( tile ) {
        delete tile.subTilesInfo;
    }
}

/**
 *
 * @param {Object} subTiles subTiles
 * @param {Boolean} issue issue
 */
function setSubTilesHasMultipleIssue( subTiles, issue ) {
    subTiles.hasMultipleIssue = issue;
}
/**
 *
 * @param {Object} subTile sub tile
 * @param {Boolean} showSeparator if true separator will shin in subtile otherwise not
 */
function showSubTileSeparator( subTile, showSeparator ) {
    subTile.showSeparator = showSeparator;
}


export default  {
    updateSubTileSelectionChange,
    createTile,
    createSubTiles,
    setSubTileAligned,
    setTileHandle,
    setSubTileHandle,
    updateSubTilesDisableStatus,
    createSubTile,
    removeSubtile,
    removeSubtiles,
    showSubTileSeparator,
    setSubTileDisable,
    setTileDisable,
    sortTiles,
    setSubTilesHasMultipleIssue,
    deleteSubTileInfo
};

