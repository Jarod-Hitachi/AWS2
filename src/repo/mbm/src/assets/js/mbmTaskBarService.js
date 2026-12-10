// @<COPYRIGHT>@
// ==================================================
// Copyright 2022.
// Siemens Product Lifecycle Management Software Inc.
// All Rights Reserved.
// ==================================================
// @<COPYRIGHT>@

/* global
 define
 */

/**
 * @module js/mbmTaskBarService
 */
import appCtxService from 'js/appCtxService';
import AwStateService from 'js/awStateService';
import mbmAlignmentInitializationService from 'js/mbmAlignmentInitializationService';
import { constants as mbmConstants } from 'js/mbmConstants';
import mbmUtils from 'js/mbmUtils';
import mbmOnDemandCompareService from 'js/mbmOnDemandCompareService';
import eventBus from 'js/eventBus';


/**
 * Returns parent
 * @returns {Object} parent
 */
function updateValueInData( taskBarContext, mbmContext, onDemandCompareSelection ) {
    if ( mbmConstants.MBM_ONDEMAND_COMPARE in taskBarContext && !taskBarContext.mbmOnDemandCompareInfo.showAssignmentState ) {
        let allPreference = appCtxService.getCtx( 'preferences' );
        let mbmFocusModeSelected = mbmUtils.getContextValue( mbmContext, mbmConstants.MBM_FOCUS_MODE );

        let mbmOnDemandCompareInfo = mbmUtils.getContextValue( taskBarContext, mbmConstants.MBM_ONDEMAND_COMPARE );
        mbmOnDemandCompareInfo.showAssignmentState =  allPreference.MBMEnableBOMFiltering[0] !== 'true' || (allPreference.MBMEnableBOMFiltering[0] === 'true' && mbmFocusModeSelected );
        mbmOnDemandCompareInfo.OnDemandCompareSelected = mbmAlignmentInitializationService.getFromLocalStorage( onDemandCompareSelection ) === 'true';

        const objToUpdate = mbmUtils.getValueToUpdate( mbmOnDemandCompareInfo, mbmConstants.MBM_ONDEMAND_COMPARE );
        mbmUtils.updateValueToContext( taskBarContext, objToUpdate );

        return taskBarContext;
    }

    return taskBarContext;
}
/**
 *
 * @param {Object} taskBarContext taskBar Context
 * @param {Boolean} toggleState taskBarContext
 */
function toggleAssignmentIndicationState( taskBarContext, toggleState ) {
    let mbmOnDemandCompareInfo = mbmUtils.getContextValue( taskBarContext, mbmConstants.MBM_ONDEMAND_COMPARE );
    mbmOnDemandCompareInfo.OnDemandCompareSelected = toggleState;
    const objToUpdate = mbmUtils.getValueToUpdate( mbmOnDemandCompareInfo, mbmConstants.MBM_ONDEMAND_COMPARE );
    mbmUtils.updateValueToContext( taskBarContext, objToUpdate );
    mbmOnDemandCompareService.setCompareToggleSelectionToLocalStorage( mbmOnDemandCompareInfo.OnDemandCompareSelected );
    eventBus.publish( 'mbm.updateChangeSummary' );
    eventBus.publish( 'mbm.assignmentStateToggleChanged', {
        taskBarContext: taskBarContext
    } );
}
export default {
    updateValueInData,
    toggleAssignmentIndicationState
};
