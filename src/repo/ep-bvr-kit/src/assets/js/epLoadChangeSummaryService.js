// @<COPYRIGHT>@
// ==================================================
// Copyright 2023.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

import soaService from 'soa/kernel/soaService';
import inputHelper from 'js/epLoadInputHelper';
import soaSvc from 'soa/kernel/soaService';
import tileInstance from 'js/epChangeSummaryTileInstance';
import _ from 'lodash';
import cdm from 'soa/kernel/clientDataModel';
import { constants as epChangeTypeConstants } from 'js/epChangeTypeConstants';

/**
 * @module js/epLoadChangeSummaryService
 */

/**
 * Load properties change summary data
 * @param {Object} configData configured data to show in tile
 * @param {Array} loadType loadType of loadObect
 * @param {Array} ignoreProperties properties to be ignore
 * @return {Object} Object of change summary
 */
function loadSummaryData( configData, loadType, ignoreProperties = [] ) {
    let inputTypeLoad = inputHelper.getLoadTypeInputs( loadType );
    let input = inputHelper.getLoadInputJSON( inputTypeLoad );
    return soaService.postUnchecked( 'Internal-MfgBvrCore-2015-03-DataManagement', 'loadObjectData3', input ).then( function( response ) {
        //check partial error if exists reject it
        if( response.ServiceData && response.ServiceData.partialErrors ) {
            throw soaSvc.createError( response.ServiceData );
        } else {
            return getProcessedChangeSummaryResponse( response, configData, ignoreProperties );
        }
    },
    function( error ) {
        throw soaSvc.createError( error );
    } );
}

/**
 * Get array of change summary information after processing response
 * @param {Object} response  object that to be processed
 * @param {Object} configData configData
 * @param {Array} ignoreProperties properties to be ignore
 * @returns {Object}  change summary information alng with flag
 **/
function getProcessedChangeSummaryResponse( response, configData, ignoreProperties ) {
    let processedDataMap = {};
    let relatedObjectsMap = getAdditionalPropsMap( response );
    let relatedObjectsMapArr = Object.entries( relatedObjectsMap );
    if( relatedObjectsMapArr ) {
        processedDataMap = getProcessedDataMap( relatedObjectsMapArr, configData, ignoreProperties );
        // add all occ level prop change to parent
        _.forEach( processedDataMap, function( value ) {
            let uid = value.vmo && cdm.isValidObjectUid( value.vmo.uid ) ? value.vmo.uid : '';
            let occlevelProps = processedDataMap.occLevelPropChangesMap[ uid ];  // store parentId and array of  {childId, occProps}
            if( occlevelProps ) {
                let changeProperty = value.changeProperty;
                if( !changeProperty ) {
                    changeProperty = {};
                    value.changeProperty = changeProperty;
                    changeProperty.showProperty = true;
                    changeProperty.childOccProperty = occlevelProps;
                }
            }
        } );
    }
    return {
        changeSummaries: Object.values( processedDataMap.changeSummaries ) || [],
        isLoadingComplete: true,
        changeRecordIdentifiers:processedDataMap.changeRecordIdentifiers
    };
}
/**
 * Get process data map for changeSummaries and occLevelPropChangesMap
 * @param {Object} relatedObjectsMapArr change notice revision
 * @param {Object} configData configData
 * @param {Array} ignoreProperties properties to be ignore
 * @returns {Object}  change summary information
 **/
function getProcessedDataMap( relatedObjectsMapArr, configData, ignoreProperties ) {
    let processedDataMap = [];
    let occLevelPropChangesMap = {}; // store parentId and array of  {childId, occProps}
    let changeRecordIdentifiers = [];
    relatedObjectsMapArr.forEach( ( additionalPropertiesMap ) => {
        if( additionalPropertiesMap[ 1 ].additionalPropertiesMap2 ) {
            let itemRevOccurenceUid = additionalPropertiesMap[ 0 ].split( '##' );
            let itemUid = itemRevOccurenceUid[ 0 ];
            let occUid = itemRevOccurenceUid[ 1 ];
            let itemRev = cdm.getObject( itemUid );
            let changeInfo = additionalPropertiesMap[ 1 ].additionalPropertiesMap2;
            let parentUid = changeInfo.parentItemRev[ 0 ];
            let parentItemRev = cdm.getObject( parentUid );
            let allPropertyInfo = changeInfo.properties ? getPropertyInfo( changeInfo, ignoreProperties ) : [];
            let propertyInfo = allPropertyInfo.propertyInfo ? allPropertyInfo.propertyInfo : [];
            let ignorePropertyInfo = allPropertyInfo.ignorePropertyInfo ? allPropertyInfo.ignorePropertyInfo : [];
            let changeType = changeInfo.changeType[ 0 ];
            let key = getKey( itemUid, occUid );
            let changeSummaryInfo = processedDataMap[ key ];
            if( !changeSummaryInfo ) {
                changeSummaryInfo = tileInstance.createTile( itemRev, parentItemRev, occUid );
                if( changeSummaryInfo ) {
                    processedDataMap[ key ] = changeSummaryInfo;
                } else {
                    return true;
                }
                let changedType = changeSummaryInfo.changeType;
                let changeRecord = itemUid + getDelimiterKey() + parentUid + getDelimiterKey() +  occUid + getDelimiterKey() + changeType;
                changeRecordIdentifiers.push( changeRecord );

                let changeProperty = changeSummaryInfo.changeProperty;
                if( !changeProperty ) {
                    changeProperty = {};
                    changeSummaryInfo.changeProperty = changeProperty;
                    changeProperty.showProperty = Boolean( propertyInfo.length > 0 );
                    changeSummaryInfo.configData = configData;
                }
                if( changeType === epChangeTypeConstants.EP_CHANGE_TYPE_OCCURENCE_UPDATED ) {
                    if( !occLevelPropChangesMap[ parentUid ] ) {
                        let occLevelPropChange = getOccPropChangesInChild( itemRev, propertyInfo );
                        occLevelPropChangesMap[ parentUid ] = occLevelPropChange;
                    }

                    changeProperty.occProperty = propertyInfo || null;

                    if( !changedType ) {
                        changedType = getChangedType( configData, changeType );
                        changeSummaryInfo.changeType = changedType;
                    }
                } else {
                    if( changeProperty.showProperty ) {
                        changeProperty.propertyInfo = propertyInfo;
                    }
                    changedType = getChangedType( configData, changeType );
                    changeSummaryInfo.changeType = changedType;
                }
                changeProperty.ignorePropertyInfo = ignorePropertyInfo;
            }
            changeSummaryInfo.parentBomLineIds = changeInfo.parentBomLineIds ? changeInfo.parentBomLineIds : [];
        }
    } );
    return {
        changeSummaries: processedDataMap,
        occLevelPropChangesMap: occLevelPropChangesMap,
        changeRecordIdentifiers: changeRecordIdentifiers
    };
}
/**
 *Get Property info which are changed
 * @param {Object} changeInfo occurrence level properties info
 *  @param {Array} ignoreProperties properties to be ignore
 * @returns {Object} object of property chnaged
 */
function getPropertyInfo( changeInfo, ignoreProperties ) {
    let propertyInfo = [];
    let ignorePropertyInfo = [];
    let properties = changeInfo.properties;
    properties.forEach( ( modifiedProperty ) => {
        let propertyChangeInfo = changeInfo[ modifiedProperty ][ 0 ].split( '##' );
        let propertyInfoObj = {
            currentUIValue: propertyChangeInfo[ 1 ],
            oldUIValue: propertyChangeInfo[ 2 ],
            propDisplayName: modifiedProperty,
            propInternalNamepropInternalName: propertyChangeInfo[ 0 ]
        };
        ignoreProperties.includes( modifiedProperty ) ?  ignorePropertyInfo.push( propertyInfoObj ) :  propertyInfo.push( propertyInfoObj );
    } );
    return {
        propertyInfo: propertyInfo,
        ignorePropertyInfo: ignorePropertyInfo
    };
}
/**
 *Get occurrence level property changes info
 * @param {Object} item revision item
 * @param {Object} propertyInfo occurrence level properties info
 * @returns {Object} object of occurrence level properies info
 */
function getOccPropChangesInChild( item, propertyInfo ) {
    return {
        uid: item.uid,
        displayName: item.props.object_string.uiValues[ 0 ],
        propertyInfo: propertyInfo || null
    };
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
 * Get prop map infor from given response
 * @param {Object} response response of loadObjectData3 soa
 * @return {Object} prop map
 */
let getAdditionalPropsMap = function( response ) {
    return response && response.relatedObjectsMap ? response.relatedObjectsMap : null;
};
/**
 * Get prop map infor from given response
 * @param {Object} configData configuration data for tile
 * @param {String} changeType configuration data for tile
 * @return {Object} changeTypeObject
 */
let getChangedType = function( configData, changeType ) {
    return {
        showType: true,
        type: Object.keys( configData.changeTypeTitle )[ changeType ],
        intType: changeType
    };
};
/**
 *Get delimiter key
 @return {String} delimeter key
 */
function getDelimiterKey() {
    return '##';
}
export default {
    loadSummaryData,
    getProcessedChangeSummaryResponse,
    getOccPropChangesInChild,
    getChangedType
};
