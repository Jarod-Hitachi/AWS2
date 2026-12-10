// @<COPYRIGHT>@
// ==================================================
// Copyright 2022.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

/**
 * Service for rendering loading time distribution data
 *
 * @module js/epBalancingTimeDistributionDataService
 */

import _ from 'lodash';
import cdm from 'soa/kernel/clientDataModel';
import epBalancingLabelsService from 'js/epBalancingLabelsService';
import epLoadService from 'js/epLoadService';
import epLoadInputHelper from 'js/epLoadInputHelper';
import epContextService from 'js/epContextService';
import { constants as epLoadConstants } from 'js/epLoadConstants';

/**
 *  loadTimeDistributionFromServer
 * @param {*} objectUid line
 * @returns {Array} stations
 */
function loadTimeDistributionFromServer( objectUid ) {
    const loadTypeInput = epLoadInputHelper.getLoadTypeInputs( [ epLoadConstants.TIME_DISTRIBUTION ], objectUid );
    // if Line Balancing was filtered by PV, I want to remember it, load TD by "ALL" and then return it back to selected PV
    const selectedProductVariant = epContextService.getProductVariantUid();
    if( selectedProductVariant ) {
        epContextService.setProductVariant( null, 'ALL', true );
    }
    return epLoadService.loadObject( loadTypeInput, false ).then( ( response ) => {
        if( selectedProductVariant ) {
            //restoring back the selected PV
            epContextService.setProductVariant( selectedProductVariant, 'PVUID', true );
        }
        return {
            responseStations: response.loadedObjectsMap.allLoadedStations,
            relatedData: response.relatedObjectsMap
        };
    } );
}

/**
  * @param {String} uid context for render function interpolation
  * @returns {Promise} react component
  */
export function loadTimeDistribution( uid ) {
    return loadTimeDistributionFromServer( uid ).then( ( { responseStations, relatedData } ) => {
        const stations = _.filter( _.map( responseStations, responseStation => {
            const station = cdm.getObject( responseStation.uid );
            let processResources = [];
            if( station.props && station.props.Mfg0processResources && station.props.Mfg0processResources.dbValues.length > 0 ) {
                const stationProcessResources = station.props.Mfg0processResources.dbValues;
                processResources = _.map( stationProcessResources, prUid => {
                    const pvData = relatedData[prUid].additionalPropertiesMap2;
                    const weighted = epBalancingLabelsService.stringToFloat( pvData.weighted[0] );
                    delete pvData.weighted;
                    const productVariants = _.map( pvData, ( time, pvUid ) => ( {
                        modelObject: cdm.getObject( pvUid ),
                        time: epBalancingLabelsService.stringToFloat( time[0] ),
                        probability: epBalancingLabelsService.stringToFloat( relatedData[pvUid].additionalPropertiesMap2.probability[0] * 100 )
                    } ) );

                    return {
                        modelObject: cdm.getObject( prUid ),
                        weighted,
                        productVariants
                    };
                } );
            }
            return {
                modelObject: station,
                taktTime: epBalancingLabelsService.stringToFloat( station.props.elb0taktTime.dbValues[0] ),
                cycleTime: epBalancingLabelsService.stringToFloat( station.props.elb0cycleTime.dbValues[0] ),
                processResources
            };
        } ), station => station.processResources.length > 0 );

        return { stations };
    } );
}

