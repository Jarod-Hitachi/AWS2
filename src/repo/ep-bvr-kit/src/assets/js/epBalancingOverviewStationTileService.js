// @<COPYRIGHT>@
// ==================================================
// Copyright 2022.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

/**
 * Service for rendering EpBalancingOverviewStationTile
 *
 * @module js/epBalancingOverviewStationTileService
 */

import epBalancingLabelsService from 'js/epBalancingLabelsService';
import epBalancingSelectionService from 'js/epBalancingSelectionService';

/**
 * @param {*} props context for render function interpolation
 * @returns {JSX.Element} react component
 */
export function epBalancingOverviewStationTileRender( props ) {
    return (
        <div className='aw-epBalancing-processResourceBar' onClick={() => stationClicked( props )} onKeyDown={() => stationClicked( props )} role='button' tabIndex='0'
            title={ props.vmo.props.bl_rev_object_name.dbValues[0] + ': ' + epBalancingLabelsService.stringToFloat( props.vmo.props.elb0cycleTime.dbValue ) }>
            {renderTimeBar( props.vmo.props, props.balancingData.loadedData.maxTimeInLine )}
        </div>
    );
}

const renderTimeBar = ( vmoProps, max ) => {
    const getStyle = epBalancingLabelsService.getNormalizedStyle( max );
    const taktTime = parseFloat( vmoProps.elb0taktTime.dbValues[ 0 ] );
    const cycleTime = parseFloat( vmoProps.elb0cycleTime.dbValues[ 0 ] );
    const availableTime = taktTime - cycleTime;
    const usedTime = cycleTime > taktTime ? taktTime : cycleTime;
    const exceedingTime = cycleTime > taktTime ? cycleTime - taktTime : 0;

    const maxTotalTime = parseFloat( max );
    const timeToSubstract = cycleTime > taktTime ? cycleTime : taktTime;
    const placeholderSize = maxTotalTime - timeToSubstract;

    return (
        <div className='aw-epBalancing-timeBar'>
            { cycleTime === 0 && <div className='aw-epBalancing-stationTileStationBarZero'></div>}
            { taktTime > 0 && usedTime > 0 && <div className='aw-epBalancing-stationTileTotalTimeBarUsedTime' {...getStyle( usedTime )}></div>}
            { availableTime > 0 && <div className='aw-epBalancing-stationTileTotalTimeBarPlaceholder' {...getStyle( availableTime )}></div>}
            <div className='aw-epBalancing-stationTileTotalTimeBarCycleTime'></div>
            { exceedingTime > 0 && <div className='aw-epBalancing-stationTileTotalTimeBarExceedingTime' {...getStyle( exceedingTime )}></div>}
            { exceedingTime > 0 && <div className='aw-epBalancing-stationTileTotalTimeBarExceedingTimeValue'>{epBalancingLabelsService.stringToFloat( cycleTime )}</div>}
            { exceedingTime === 0 && <div className='aw-epBalancing-stationTileTotalTimeBarExceedingTimeValue'></div>}
            { cycleTime < maxTotalTime && taktTime < maxTotalTime && <div className='aw-epBalancing-stationTileTotalTimeBarPlaceholder' {...getStyle( placeholderSize )}></div>}
        </div>
    );
};

/**
 * stationClicked
 * @param {*} props component props
 */
function stationClicked( props ) {
    epBalancingSelectionService.updateSelection( props.balancingData, props.vmo );
}
