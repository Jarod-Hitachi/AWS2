// @<COPYRIGHT>@
// ==================================================
// Copyright 2024.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

/**
 * Service for rendering EpProcessResourceTileUtilizationTooltip
 *
 * @module js/epProcessResourceTileUtilizationTooltipService
 */

/**
 * epProcessResourceTileUtilizationTooltipRender
 *
 * @param {*} props component props
 * @returns {JSX} render
 */
export function epProcessResourceTileUtilizationTooltipRender( { subPanelContext, i18n } ) {
    const params = subPanelContext.params;
    const title = getTitle( params, i18n );
    const titleClass = params.inThreshold ? 'aw-epBalancing-processResourceBarInThresholdTooltipTitle' : 'aw-epBalancing-processResourceBarExceedingTooltipTitle';
    const titleClassName = `aw-epBalancing-processResourceBarTooltipTitle ${titleClass}`;
    const currAllocationVal =  params.workContent.toFixed( 2 ) + ' ' + subPanelContext.timeUnits;
    const availableVal = params.availableTimeToTaktTime.toFixed( 2 ) + ' ' + subPanelContext.timeUnits;
    const taktTimeVal = params.taktTime.toFixed( 2 ) + ' ' + subPanelContext.timeUnits;
    const rangeVal = params.lowerThreshold.toFixed( 2 ) + ' - ' + params.upperThreshold.toFixed( 2 ) + ' ' + subPanelContext.timeUnits;

    const tooltipData = [ {
        name: i18n.currentAllocation,
        value: currAllocationVal
    },
    {
        name: i18n.available,
        value: availableVal
    },
    {
        name: i18n.taktTime,
        value: taktTimeVal
    },
    {
        name: i18n.range,
        value: rangeVal
    } ];

    return (
        <div className='aw-epBalancing-processResourceBarTooltip'>
            <div className={titleClassName}>{title}</div>
            {tooltipData.map( entry => renderEntry( entry ) )}
        </div>
    );
}

/**
 *
 * @param {Object} entry tooltip name & value entry
 *
 * @returns {JSX} render
 */
function renderEntry( entry ) {
    return (
        <div className='sw-row aw-epBalancing-processResourceBarTooltipTitle'>
            <div className='sw-column aw-epBalancing-textEllipses aw-epBalancing-processResourceBarTooltipParamName'>{entry.name}</div>
            <div className='sw-column aw-epBalancing-textEllipses'>{entry.value}</div>
        </div>
    );
}

/**
 * Get tooltip title
 *
 * @param {Object} params all the calculations
 * @param {Object} i18n strings
 *
 * @returns {String} the title to display
 */
function getTitle( params, i18n ) {
    let title = '';
    if( params.inThreshold ) {
        title = i18n.withinRange;
    } else if ( params.exceedingTime ) {
        title = i18n.exceedingTaktTime;
    } else if ( params.exceedingThreshold ) {
        title = i18n.exceedingThreshold;
    } else if ( params.availableTimeToLowerThreshold > 0 ) {
        title = i18n.belowThreshold;
    }
    return title;
}

export default {
    epProcessResourceTileUtilizationTooltipRender
};
