// Copyright (c) 2020 Siemens
/**
 * @module js/epValidationModeUtil
 */
import appCtxSvc from 'js/appCtxService';
import epActivitiesService from 'js/epActivitiesService';
import epVariantConfigurationService from 'js/epVariantConfigurationService';
import epTimeStudiesService from 'js/epTimeStudiesService';

const EP_VALIDATION_MODE = 'epPageContext.showValidationPanel';

/**
 * toggle Validation Mode
 */
export function toggleValidationMode() {
    let isValidationDisplayed = appCtxSvc.getCtx( EP_VALIDATION_MODE ) ? appCtxSvc.getCtx( EP_VALIDATION_MODE ) : false;

    // In case other panel is currently active - close it
    if( isValidationDisplayed === false ) {
        epVariantConfigurationService.closeVariantConfigurationPanel();
        epActivitiesService.toggleActivitiesTable( null );
        epTimeStudiesService.closeTimeStudiesPanel();
    }

    appCtxSvc.updatePartialCtx( EP_VALIDATION_MODE, !isValidationDisplayed );
}

/**
 * Close the validation panel
 */
export function closeValidationPanel() {
    appCtxSvc.unRegisterCtx( EP_VALIDATION_MODE );
}

const exports = {
    toggleValidationMode,
    closeValidationPanel
};

export default exports;
