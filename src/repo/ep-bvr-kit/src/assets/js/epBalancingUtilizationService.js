// @<COPYRIGHT>@
// ==================================================
// Copyright 2024.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

/**
 * Balancing Utilization service
 *
 * @module js/epBalancingUtilizationService
 */

import epObjectPropertyCacheService from 'js/epObjectPropertyCacheService';
import epBalancingLabelsService from 'js/epBalancingLabelsService';
import { constants as epLoadConstants } from 'js/epLoadConstants';
import { constants as epBvrConstants } from 'js/epBvrConstants';
import saveInputWriterService from 'js/saveInputWriterService';
import epSaveService from 'js/epSaveService';
import epLoadInputHelper from 'js/epLoadInputHelper';
import AwPromiseService from 'js/awPromiseService';
import epReloadService from 'js/epReloadService';
import epLoadService from 'js/epLoadService';
import appCtxService from 'js/appCtxService';
import eventBus from 'js/eventBus';
import _ from 'lodash';

const EP_LineBalancingProcessResourceUtilization = 'preferences.EP_LineBalancingProcessResourceUtilization';
const NA = 'N/A';
const THRESHOLDS_CACHE_KEY = 'thresholds';

let utilizationMode = undefined;

/**
 * Is Line Balancing page in utilization mode according to EP_LineBalancingProcessResourceUtilization preference
 *
 * @returns {Boolean} is utilization mode
 */
export function getIsUtilizationMode() {
    if( utilizationMode ) {
        return utilizationMode;
    }
    const prefValue = appCtxService.getCtx( EP_LineBalancingProcessResourceUtilization );
    utilizationMode =  prefValue && ( prefValue[0].toLowerCase() === 'true' || prefValue[0] === true );
    return utilizationMode;
}

/**
 * get Utilized time
 *
 * @param {number} time  the time
 * @param {number} taktTime  the takt Time
 *
 * @returns {number} time according to utilization preference value
 */
export function getUtilizedTime( time, taktTime ) {
    if ( getIsUtilizationMode() ) {
        if ( taktTime === 0 ) {
            return NA;
        }
        return epBalancingLabelsService.stringToFloat( time * 100 / taktTime ) + '%';
    }
    return epBalancingLabelsService.stringToFloat( time );
}

/**
 * Get balancing scope chips data
 *
 * @param {Object} balancingScope balancing scope
 *
 * @returns {Object} chips data
 */
export function getChipsData( balancingScope ) {
    const chipsData = [
        {
            prType: epBvrConstants.HUMAN_TYPE,
            chipType: 'BUTTON',
            iconId: 'indicatorHuman',
            labelDisplayName: 'N/A'
        },
        {
            prType: epBvrConstants.MACHINE_TYPE,
            chipType: 'BUTTON',
            iconId: 'indicatorMachine',
            labelDisplayName: 'N/A'
        }
    ];

    if ( balancingScope ) {
        const balancingScopeThreshold = getObjectUtilizationFromCache( balancingScope );
        balancingScopeThreshold && chipsData.forEach( chip => {
            const thresholdPerType = balancingScopeThreshold[ chip.prType ];
            if( thresholdPerType ) {
                const lowerThresholdVal = thresholdPerType.lower;
                const upperThresholdVal = thresholdPerType.upper;
                if( lowerThresholdVal && upperThresholdVal ) {
                    chip.labelDisplayName = lowerThresholdVal + '-' + upperThresholdVal + '%';
                }
            }
        } );
    }

    return chipsData;
}

/**
 * Get process resource threshold lower and upper values according to process resource type
 *
 * @param {Object} scopeThreshold the scope threshold from server load
 * @param {String} processResourceType the process resource type
 *
 * @returns {Object} the lower and upper threshold values
 */
function getTypeThreshold( scopeThreshold, processResourceType ) {
    let lowerThresholdVal = undefined;
    let upperThresholdVal = undefined;
    if( scopeThreshold ) {
        const typeThresholdIndx = scopeThreshold.elb0ThresholdPRTypes.indexOf( processResourceType );
        if( typeThresholdIndx > -1 ) {
            lowerThresholdVal = scopeThreshold.elb0LowerThresholds[ typeThresholdIndx ];
            upperThresholdVal = scopeThreshold.elb0UpperThresholds[ typeThresholdIndx ];
        }
    }
    return {
        lowerThresholdVal,
        upperThresholdVal
    };
}


/**
 * Get the station/ line/ zone utilization
 *
 * @param {Object} scopeObj the station/ line/ zone to get its utilization
 *
 * @returns {Object} the scope object utilization
 */
export function getScopeUtilization( scopeObj ) {
    let humanLowerVal = '';
    let humanUpperVal = '';
    let machineLowerVal = '';
    let machineUpperVal = '';
    if( scopeObj ) {
        const loadTypeInput = epLoadInputHelper.getLoadTypeInputs( [ epLoadConstants.GET_UTILIZATION_THRESHOLD_VALUES ], scopeObj.uid );
        return epLoadService.loadObject( loadTypeInput, false ).then( ( response ) => {
            const scopeThreshold = response.relatedObjectsMap[scopeObj.uid]?.additionalPropertiesMap2;
            const humanThreshold = getTypeThreshold( scopeThreshold, epBvrConstants.HUMAN_TYPE );
            const machineThreshold = getTypeThreshold( scopeThreshold, epBvrConstants.MACHINE_TYPE );
            humanLowerVal = humanThreshold ? humanThreshold.lowerThresholdVal : '';
            humanUpperVal = humanThreshold ? humanThreshold.upperThresholdVal : '';
            machineLowerVal = machineThreshold ? machineThreshold.lowerThresholdVal : '';
            machineUpperVal = machineThreshold ? machineThreshold.upperThresholdVal : '';
            const hasStationUtilization = humanThreshold !== undefined ||  machineThreshold !== undefined;
            return {
                humanLowerVal,
                humanUpperVal,
                machineLowerVal,
                machineUpperVal,
                hasStationUtilization: hasStationUtilization
            };
        } );
    }
    return AwPromiseService.instance.resolve( {
        humanLowerVal,
        humanUpperVal,
        machineLowerVal,
        machineUpperVal,
        hasStationUtilization: false
    } );
}

/**
 * Set the station/ line/ zone utilization
 *
 * @param {Object} scopeObj the station/ line/ zone to set its utilization
 * @param {Object} humanLower human lower threshold value
 * @param {Object} humanUpper human upper threshold value
 * @param {Object} machineLower machine lower threshold value
 * @param {Object} machineUpper machine upper threshold value
 *
 * @returns {Object} ep.utilizationUpdated event
 */
export function setUtilization( scopeObj, humanLower, humanUpper, machineLower, machineUpper ) {
    eventBus.publish( 'ep.closeUtilizationPopup' );

    let newThresholdValues = {
        elb0LowerThresholds: [],
        elb0UpperThresholds: [],
        elb0ThresholdPRTypes: []
    };

    if( humanLower !== '' ) {
        newThresholdValues.elb0LowerThresholds.push( humanLower.toString() );
        newThresholdValues.elb0UpperThresholds.push( humanUpper.toString() );
        newThresholdValues.elb0ThresholdPRTypes.push( epBvrConstants.HUMAN_TYPE );
    }
    if( machineLower !== '' ) {
        newThresholdValues.elb0LowerThresholds.push( machineLower.toString() );
        newThresholdValues.elb0UpperThresholds.push( machineUpper.toString() );
        newThresholdValues.elb0ThresholdPRTypes.push( epBvrConstants.MACHINE_TYPE );
    }

    let saveInputWriter = saveInputWriterService.get();
    saveInputWriter.setUtilization( scopeObj, newThresholdValues );

    const isStationScope = scopeObj.modelType.typeHierarchyArray.indexOf( 'Mfg0BvrProcessStation' ) > -1;
    if( newThresholdValues.elb0ThresholdPRTypes.length === 0 || !isStationScope ) {
        const epTaskPageContext = appCtxService.getCtx( 'epTaskPageContext' );
        const balancingScope = epTaskPageContext.loadedObject;
        epReloadService.registerReloadInput( epLoadConstants.LINE_BALANCING_STATIONS, { reloadTypeName: epLoadConstants.LINE_BALANCING_STATIONS, object: balancingScope } );
    } else {
        epReloadService.registerReloadInput( epLoadConstants.LINE_BALANCING_STATIONS, { reloadTypeName: epLoadConstants.LINE_BALANCING_STATIONS, object: scopeObj } );
    }

    return epSaveService.saveChanges( saveInputWriter, true, [ scopeObj ] ).then( response => {
        epReloadService.unregisterReloadInput( epLoadConstants.LINE_BALANCING_STATIONS );
        eventBus.publish( 'ep.utilizationUpdated', { updatedObj: response.relatedObjectsMap, isStationScope, scopeObj } );
    } );
}

/**
 * Update the current station utilization object according to the last utilization update
 *
 * @param {Object} vmo the station vmo to update its utilization values
 * @param {ObjectArray} eventData the save utilization soa call response of the object that their utilization should be updated
 *
 * @returns {Object} the station vmo with its updated utilization values
 */
export function utilizationUpdated( vmo, eventData ) {
    if( eventData.updatedObj && eventData.updatedObj[ vmo.uid ] ) {
        setObjectUtilizationInCache( vmo, eventData.updatedObj[ vmo.uid ].additionalPropertiesMap2 );
    } else if ( !eventData.isStationScope || eventData.isStationScope && vmo.uid === eventData.scopeObj.uid ) {
        setObjectUtilizationInCache( vmo, undefined );
    }
    return vmo;
}

/**
 * setObjectUtilizationInCache
 *
 * @param {ModelObject} object on which we want utilization
 * @param {Object} thresholds arrays of types + upper / lower thresholds
 */
export function setObjectUtilizationInCache( { uid }, thresholds ) {
    if ( thresholds ) {
        const { elb0ThresholdPRTypes, elb0CalculatedLowerThresholds, elb0LowerThresholds, elb0CalculatedUpperThresholds, elb0UpperThresholds } = thresholds;
        const thresholdsForTypes = _.zipWith( elb0ThresholdPRTypes, elb0LowerThresholds || elb0CalculatedLowerThresholds,
            elb0UpperThresholds || elb0CalculatedUpperThresholds, ( prType, lower, upper ) => ( {
                prType,
                lower,
                upper
            } ) );
        const thresholdsForCache = _.keyBy( thresholdsForTypes, 'prType' );
        epObjectPropertyCacheService.setProperty( uid, THRESHOLDS_CACHE_KEY, thresholdsForCache );
    } else {
        epObjectPropertyCacheService.setProperty( uid, THRESHOLDS_CACHE_KEY, undefined );
    }
}

/**
 * getObjectUtilizationFromCache
 *
 * @param {ModelObject} object on which we want utilization
 * @returns {Object} thresholds
 */
export function getObjectUtilizationFromCache( { uid } ) {
    return epObjectPropertyCacheService.getProperty( uid, THRESHOLDS_CACHE_KEY );
}

/**
 * removeObjectUtilizationFromCache
 *
 * @param {ModelObject} object on which we want to remove utilization
 */
export function removeObjectUtilizationFromCache( { uid } ) {
    epObjectPropertyCacheService.clearPropertyKeyCache( uid, THRESHOLDS_CACHE_KEY );
}

export default {
    getIsUtilizationMode,
    getUtilizedTime,
    getChipsData,
    getScopeUtilization,
    setUtilization,
    utilizationUpdated,
    setObjectUtilizationInCache,
    getObjectUtilizationFromCache,
    removeObjectUtilizationFromCache
};
