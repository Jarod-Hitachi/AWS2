// @<COPYRIGHT>@
// ==================================================
// Copyright 2020.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

/*global
 */

/**
 * This service helps attach a workflow indication to an vmo.
 *
 * @module js/epWorkflowIndicationService
 */
import { constants as epBvrConstants } from 'js/epBvrConstants';
import iconSvc from 'js/iconService';
import localeService from 'js/localeService';

const TEXT_BUNDLE = localeService.getLoadedText( 'WorkflowMessages' );

const RELEASED_ICON = 'indicatorReleased16';
const WORKFLOW_ICON = 'indicatorWorkflow16';
const SVG_SUFFIX = '.svg';

const RELEASED_INDICATOR = {
    name: 'release',
    icon: RELEASED_ICON,
    image: iconSvc.getTypeIconFileUrl( RELEASED_ICON ) + SVG_SUFFIX,
    tooltip: TEXT_BUNDLE.ReleasedStatusTooltip
};

const WORKFLOW_INDICATOR = {
    name: 'workflow',
    icon: WORKFLOW_ICON,
    image: iconSvc.getTypeIconFileUrl( WORKFLOW_ICON ) + SVG_SUFFIX,
    tooltip: TEXT_BUNDLE.InWorkflowTooltip
};

/**
 * Add the workflow indication to the passed VMO
 * @param {viewModelObject} vmo - a given viewModelObject
 */
function updateVmoToWorkflow( vmo ) {
    vmo.indicators = [];
    // released
    const releaseStatusProperty = vmo.props[ epBvrConstants.LAST_RELEASE_STATUS_ATTR ] ? vmo.props[ epBvrConstants.LAST_RELEASE_STATUS_ATTR ].dbValues : null;
    const objectHasReleaseStatusFlag = releaseStatusProperty !== null && releaseStatusProperty.length > 0 && releaseStatusProperty[ 0 ] !== '';
    if( objectHasReleaseStatusFlag ) {
        const releasedName = vmo.props[ epBvrConstants.LAST_RELEASE_STATUS_ATTR ] ? vmo.props[ epBvrConstants.LAST_RELEASE_STATUS_ATTR ].uiValues[ 0 ] : null;
        vmo.indicators.push( {
            ...RELEASED_INDICATOR,
            tooltip: RELEASED_INDICATOR.tooltip + ' ' + releasedName
        } );
    }

    // workflow
    const inProcessProperty = vmo.props[ epBvrConstants.IN_PROCESS ] ? vmo.props[ epBvrConstants.IN_PROCESS ].dbValues : null;
    const objectIsInWorkflowFlag = inProcessProperty !== null && inProcessProperty[ 0 ].toLowerCase() === 'true';
    if( objectIsInWorkflowFlag ) {
        const workflowName = vmo.props[ epBvrConstants.BL_REV_ALLWORKFLOW ] ? vmo.props[ epBvrConstants.BL_REV_ALLWORKFLOW ].uiValues[ 0 ] : null;
        vmo.indicators.push( {
            ...WORKFLOW_INDICATOR,
            tooltip: WORKFLOW_INDICATOR.tooltip + ' ' + workflowName
        } );
    }
}

export default {
    updateVmoToWorkflow
};
