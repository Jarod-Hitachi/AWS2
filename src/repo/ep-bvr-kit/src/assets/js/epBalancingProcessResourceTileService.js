// @<COPYRIGHT>@
// ==================================================
// Copyright 2022.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

/**
 * Service for rendering EpBalancingProcessResourceTile
 *
 * @module js/epBalancingProcessResourceTileService
 */

import AwIcon from 'viewmodel/AwIconViewModel';
import epBalancingLabelsService from 'js/epBalancingLabelsService';
import localeService from 'js/localeService';
import epTimeUnitsService from 'js/epTimeUnitsService';
import epBalancingUtilizationService from 'js/epBalancingUtilizationService';
import { ExtendedTooltip } from 'js/hocCollection';

const DivExtendedTooltip = ExtendedTooltip( 'div' );

const balancingMessages = localeService.getLoadedText( 'BalancingMessages' );
const timeUnits = epTimeUnitsService.getCurrentTimeUnitShort();

/**
 * @param {*} props context for render function interpolation
 * @returns {JSX.Element} react component
 */
export function epBalancingProcessResourceTileRender( props ) {
    let classes = 'aw-epBalancing-processResourceBar';

    const max = props.balancingData.loadedData.maxTimeInLine;
    const getStyle = epBalancingLabelsService.getNormalizedStyle( max );
    if( props.vmo.type === 'Mfg0BvrProcessResource' ) {
        if( props.balancingData.selectionData.processResource && props.balancingData.selectionData.processResource.uid === props.vmo.uid ) {
            classes = `${classes} aw-epBalancing-selected`;
        }
        const isUtilizationMode = epBalancingUtilizationService.getIsUtilizationMode();
        return (
            <div vmouid={props.vmo.uid} className={classes}>
                {renderNameAndCapacityContainer( props.vmo.props )}
                { isUtilizationMode ? renderThresholdTimeBar( props, max, getStyle ) : renderTimeBar( props.vmo.props, max, getStyle ) }
                {renderWorkTime( props.vmo.props, props.viewModel )}
            </div>
        );
    }

    if( props.balancingData.loadedData.allProcessResources.length > 0 ) {
        // line has process resources - show unassigned bar
        // TODO need to get the real bar classes and data

        if( props.vmo.props.elb0unassignedOpsByPV.dbValues.length === 0 ) {
            // no unassigned operations
            return null;
        }

        const unassignedTime = props.vmo.props.elb0unassignedTimeByPV.displayValues[ 0 ];
        const placeholderSize = max - parseFloat( unassignedTime );
        classes = `${classes} aw-epBalancing-unassignedBar`;

        if( props.balancingData.selectionData.station && props.balancingData.selectionData.station.uid === props.vmo.uid && props.balancingData.selectionData.unassigned ) {
            classes = `${classes} aw-epBalancing-selected`;
        }
        return (
            <div vmouid={props.vmo.uid} className={classes}>
                <div className='aw-epBalancing-stationTileUnassignedTitle' title={ balancingMessages.unassigned }>{ balancingMessages.unassigned }</div>
                <div className='aw-epBalancing-timeBar'>
                    <div className='aw-epBalancing-stationTileTotalTimeBarUnassignedTime' {...getStyle( unassignedTime )}></div>
                    <div className='aw-epBalancing-stationTileUnassignedBarPlaceholder'></div>
                    <div className='aw-epBalancing-stationTileTotalTimeBarPlaceholder' {...getStyle( placeholderSize )}></div>
                </div>
                <div className='aw-epBalancing-stationTileTotalTimeField' title={ balancingMessages.totalTime + ' ' + epBalancingLabelsService.stringToFloat( unassignedTime ) + ' ' + timeUnits }>{epBalancingLabelsService.stringToFloat( unassignedTime )}</div>
            </div>
        );
    }

    // line dose not have process resources - show station bar
    return (
        <div className={classes}>
            {renderTimeBar( props.vmo.props, max, getStyle )}
            {renderWorkTime( props.vmo.props, props.viewModel )}
        </div>
    );
}

const renderTimeBar = ( vmoProps, max, getStyle, isInThresholdMode ) => {
    const taktTime = parseFloat( vmoProps.elb0taktTime.dbValues[ 0 ] );
    const workContent = parseFloat( vmoProps.elb0workContentByPV.dbValues[ 0 ] );
    const availableTime = taktTime - workContent;
    const usedTime = workContent > taktTime ? taktTime : workContent;
    const exceedingTime = workContent > taktTime ? workContent - taktTime : 0;
    const availableTimeClass = availableTime < 0 ? 'aw-epBalancing-stationTileTotalTimeBarExceedingTimeValue' : 'aw-epBalancing-stationTileTotalTimeBarAvailableTimeValue';
    const barClass = exceedingTime > 0 && isInThresholdMode ? 'aw-epBalancing-stationTileTotalTimeBarExceedingTime' : 'aw-epBalancing-stationTileTotalTimeBarUsedTime';

    const maxTotalTime = parseFloat( max );
    const timeToSubstract = workContent > taktTime ? workContent : taktTime;
    const placeholderSize = maxTotalTime - timeToSubstract;
    return (
        <div className='aw-epBalancing-timeBar' title={ balancingMessages.numericModeStationTitle.format( taktTime.toFixed( 2 ), timeUnits, availableTime.toFixed( 2 ), timeUnits )}>
            { taktTime > 0 && usedTime > 0 && <div className={ barClass } {...getStyle( usedTime )}></div>}
            { availableTime > 0 && <div className='aw-epBalancing-stationTileTotalTimeBarPlaceholder' {...getStyle( availableTime )}></div>}
            <div className='aw-epBalancing-stationTileTotalTimeBarCycleTime'></div>
            { exceedingTime > 0 && <div className='aw-epBalancing-stationTileTotalTimeBarExceedingTime' {...getStyle( exceedingTime )}></div>}
            <div className={availableTimeClass}>{epBalancingLabelsService.stringToFloat( availableTime )}</div>
            {workContent < maxTotalTime && taktTime < maxTotalTime && <div className='aw-epBalancing-stationTileTotalTimeBarPlaceholder' {...getStyle( placeholderSize )}></div>}
        </div>
    );
};

const getRenderThresholdTimeBarParams = ( lowerThresholdVal, upperThresholdVal, taktTime, workContent ) => {
    const lowerThreshold = parseFloat( lowerThresholdVal ) * taktTime / 100;
    const upperThreshold = parseFloat( upperThresholdVal ) * taktTime / 100;
    const availableTimeToLowerThreshold = lowerThreshold - workContent;
    const availableTimeToUpperThreshold = upperThreshold - workContent;
    const thresholdRange = upperThreshold - lowerThreshold;
    const availableTimeToTaktTime = taktTime - workContent;
    const exceedingThreshold = workContent > upperThreshold && workContent < taktTime;
    return {
        lowerThreshold,
        upperThreshold,
        availableTimeToLowerThreshold,
        availableTimeToUpperThreshold,
        thresholdRange,
        availableTimeToTaktTime,
        exceedingThreshold,
        taktTime,
        workContent,
        timeFromLowerToUpper: availableTimeToLowerThreshold < 0 ? availableTimeToUpperThreshold : thresholdRange,
        availableTime: availableTimeToLowerThreshold > 0 ? availableTimeToLowerThreshold : availableTimeToUpperThreshold,
        usedTimeToLowerThreshold: workContent > lowerThreshold ? lowerThreshold : workContent,
        usedTimeToUpperThreshold: workContent > upperThreshold ? thresholdRange : workContent - lowerThreshold,
        usedTimeToTaktTime: workContent > taktTime ? taktTime - upperThreshold : workContent - upperThreshold,
        freeTimeToTaktTime: availableTimeToUpperThreshold > 0 ? taktTime - upperThreshold : availableTimeToTaktTime,
        exceedingTime: workContent > taktTime ? workContent - taktTime : 0,
        inThreshold: workContent >= lowerThreshold && workContent <= upperThreshold
    };
};

const renderThresholdTimeBar = ( { vmo, thresholds }, max, getStyle ) => {
    const vmoProps = vmo.props;
    const prType = vmoProps.mbc0processResourceType.dbValue;
    const taktTime = parseFloat( vmoProps.elb0taktTime.dbValues[ 0 ] );
    const thresholdsForPr = thresholds[prType];
    if( thresholdsForPr && taktTime ) {
        const { lower, upper } = thresholdsForPr;
        const workContent = parseFloat( vmoProps.elb0workContentByPV.dbValues[ 0 ] );
        const params = getRenderThresholdTimeBarParams( lower, upper, taktTime, workContent );

        const availableTimeClass = params.availableTimeToUpperThreshold < 0 || params.availableTimeToLowerThreshold > 0 ? 'aw-epBalancing-stationTileTotalTimeBarExceedingTimeValue' : 'aw-epBalancing-stationTileTotalTimeBarAvailableTimeValue';
        const exceedingClass = params.exceedingThreshold ? 'aw-epBalancing-stationTileTotalTimeBarExceedingUpperThreshold' : 'aw-epBalancing-stationTileTotalTimeBarExceedingTime';
        const barClass = params.inThreshold ? 'aw-epBalancing-stationTileTotalTimeBarUsedTime' : exceedingClass;
        const maxTotalTime = parseFloat( max );
        const timeToSubstract = workContent > taktTime ? workContent : taktTime;
        const placeholderSize = maxTotalTime - timeToSubstract;
        const tooltipView = {
            view: 'EpProcessResourceTileUtilizationTooltip'
        };
        const tooltipData = {
            params: params,
            timeUnits: timeUnits
        };
        return (
            <DivExtendedTooltip className='aw-epBalancing-timeBar' extendedTooltip={tooltipView} extendedTooltipContext={tooltipData}>
                <div className='aw-epBalancing-stationTileRangeBoxPanel'>
                    <div style={{ flexGrow: params.lowerThreshold }}></div>
                    <div className='aw-epBalancing-stationTileRangeBox' style={{ flexGrow: params.thresholdRange }}></div>
                    <div className='aw-epBalancing-stationTileRangeAvailableTime'></div>
                    <div style={{ flexGrow: maxTotalTime - params.upperThreshold }}></div>
                </div>
                { taktTime > 0 && params.usedTimeToLowerThreshold > 0 && <div className={ barClass } style={{ flexGrow: params.usedTimeToLowerThreshold }}></div>}
                { params.availableTimeToLowerThreshold > 0 && <div className='aw-epBalancing-stationTileTotalTimeBarPlaceholder' style={{ flexGrow: params.availableTimeToLowerThreshold }}></div>}

                { taktTime > 0 && workContent > params.lowerThreshold > 0 && <div className={ barClass } style={{ flexGrow: params.usedTimeToUpperThreshold }}></div>}
                { params.availableTimeToUpperThreshold > 0 && <div className='aw-epBalancing-stationTileTotalTimeBarPlaceholder' style={{ flexGrow: params.timeFromLowerToUpper }}></div>}

                { taktTime > 0 && workContent > params.upperThreshold && <div className={ barClass } style={{ flexGrow: params.usedTimeToTaktTime }}></div>}
                { params.availableTimeToTaktTime > 0 && <div className='aw-epBalancing-stationTileTotalTimeBarPlaceholder' style={{ flexGrow: params.freeTimeToTaktTime }}></div>}

                <div className='aw-epBalancing-stationTileTotalTimeBarCycleTime'></div>

                { params.exceedingTime > 0 && <div className={ barClass } style={{ flexGrow: params.exceedingTime }}></div>}
                <div className={availableTimeClass}>{epBalancingLabelsService.stringToFloat( params.availableTime )}</div>
                {workContent < maxTotalTime && taktTime < maxTotalTime && <div className='aw-epBalancing-stationTileTotalTimeBarPlaceholder' {...getStyle( placeholderSize )}></div>}
            </DivExtendedTooltip>
        );
    }
    return renderTimeBar( vmoProps, max, getStyle, true );
};

const renderNameAndCapacityContainer = ( vmoProps ) => {
    const lowCapacity = vmoProps.capacity.dbValues[0] && vmoProps.capacity.dbValues[0] < 100;
    const capacityTitle = balancingMessages.capacity + ' ' + parseInt( vmoProps.capacity.displayValues[0] ) + '%';
    const stationName = balancingMessages.name + ' ' + vmoProps.bl_rev_object_name.displayValues[0];
    const tooltip = lowCapacity ? stationName + ', ' + capacityTitle : stationName;
    return (
        <div className='aw-epBalancing-stationTilePrNameAndCapacityContainer' title={tooltip}>
            { vmoProps.mbc0processResourceType.dbValue === 'Human' && <AwIcon iconId='indicatorHuman16'></AwIcon>}
            { vmoProps.mbc0processResourceType.dbValue === 'Machine' && <AwIcon iconId='indicatorMachine16'></AwIcon>}
            {vmoProps.elb0sharedWithStations.dbValues && vmoProps.elb0sharedWithStations.dbValues.length > 1 && <AwIcon iconId='indicatorShared'></AwIcon>}
            <div className='aw-epBalancing-textEllipses aw-epBalancing-stationTileProcessResourceName'>{vmoProps.bl_rev_object_name.displayValues[0]}</div>
            { lowCapacity && <AwIcon iconId='indicatorCapacity16'></AwIcon>}
        </div>
    );
};

const renderWorkTime = ( props, viewModel ) => {
    return (
        <div className='aw-epBalancing-stationTileTotalTimeField' title={ balancingMessages.totalTime + ' ' + props.elb0workContentByPV.displayValues[0] + ' ' + timeUnits }>
            {viewModel.data.prUtilizedWorkContentByPv}
        </div>
    );
};
