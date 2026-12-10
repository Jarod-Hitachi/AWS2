// Copyright (c) 2024 Siemens

import epLoadService from 'js/epLoadService';
import cdm from 'soa/kernel/clientDataModel';
import mfeTypeUtils from 'js/utils/mfeTypeUtils';
import AwPromiseService from 'js/awPromiseService';
import epLoadInputHelper from 'js/epLoadInputHelper';
import epBalancingService from 'js/epBalancingService';
import { constants as epBvrConstants } from 'js/epBvrConstants';
import { constants as epLoadConstants } from 'js/epLoadConstants';
import mfeVMOService from 'js/services/mfeViewModelObjectLifeCycleService';
import epObjectPropertyCacheService from 'js/epObjectPropertyCacheService';
import epBalancingUtilizationService from 'js/epBalancingUtilizationService';
import eventBus from 'js/eventBus';

/**
 * EP Time Study utilization service
 *
 * @module js/epTimeStudyUtilizationService
 */


/**
 * Get the station utilization
 *
 * @param {Object} stationUid the station uid to load its utilization
 * @returns {Object} object that contains the list of stations and length of that list
 */
export function loadStationUtilization( stationUid ) {
    let stationVmo;
    let loadedData = {};
    if( stationUid ) {
        epBalancingService.registerStationTilesPolicy();
        const loadTypeInput = epLoadInputHelper.getLoadTypeInputs( [ epLoadConstants.STATION_TILE, epLoadConstants.GET_UTILIZATION_THRESHOLD_VALUES, epLoadConstants.GET_PROPERTIES,
            epLoadConstants.PRODUCTION_PROGRAM ], stationUid, [
            'elb0cycleTime', 'elb0taktTime',
            'elb0taktTimeConverted', 'elb0workContentByPV'
        ] );
        return epLoadService.loadObject( loadTypeInput, false ).then( response => {
            if( response && response.ServiceData && response.ServiceData.modelObjects ) {
                const resModelObjects = response.ServiceData.modelObjects;
                if( resModelObjects[ stationUid ] ) {
                    stationVmo = mfeVMOService.createViewModelObjectFromModelObject( cdm.getObject( stationUid ) );
                }
            }

            const utilizationData = response.relatedObjectsMap;
            if( epBalancingUtilizationService.getIsUtilizationMode() && utilizationData ) {
                const threshold = utilizationData[stationUid]?.additionalPropertiesMap2;
                epBalancingUtilizationService.setObjectUtilizationInCache(stationVmo, threshold);
            }

            const balancingStations = [ stationVmo ];
            const scopeTaktTime = parseFloat( stationVmo.props.elb0taktTimeConverted.displayValues[ 0 ] );
            const calculateInformation = epBalancingService.calculateBalancingInformation( balancingStations, scopeTaktTime );
            const allProcessResources = getAllProcessResources( calculateInformation.allProcessResources );
            const relatedObjects = [ ...balancingStations, ...allProcessResources ];
            loadedData = { balancingStations, scopeTaktTime, relatedObjects, ...calculateInformation };
            return {
                loadedData
            };
        } );
    }
    return AwPromiseService.instance.defer().promise;
}

/**
 * Get a list of all the process resources
 *
 * @param {ObjectArray} processResourcesPerStation each entry has a station and its process resources
 *
 * @returns {ObjectArray} allProcessResources
 */
function getAllProcessResources( processResourcesPerStation ) {
    let allProcessResources = [];
    processResourcesPerStation.forEach( entry => {
        allProcessResources = [ ...allProcessResources, ...entry.instances ];
    } );
    return allProcessResources;
}

/**
 * Get the station uid from the tree study tree root
 *
 * @param {Object} eventData the study tree load event data
 * @returns {String} station uid
 */
export function getStationUid( eventData ) {
    let stationUid = null;
    if( eventData.treeLoadInput.rootNode.totalChildCount > 0 ) {
        const displayedRootNode = eventData.treeLoadInput.rootNode.children[0];
        if( mfeTypeUtils.isOfType( displayedRootNode, epBvrConstants.MFG_PROCESS_STATION ) ) {
            stationUid = displayedRootNode.uid;
            eventBus.publish( 'epTimeStudy.stationUid', stationUid );
        }
    }
    return stationUid;
}


export default {
    loadStationUtilization,
    getStationUid
};
