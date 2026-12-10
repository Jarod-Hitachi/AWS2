// Copyright (c) 2022 Siemens

/**
 * @module js/pca0ConstraintsHeaderService
 */

import appCtxService from 'js/appCtxService';
import { constants as veConstants } from 'js/pca0VariabilityExplorerConstants';
import { getBaseUrlPath } from 'app';
import pca0Constants from 'js/Pca0Constants';
import pca0RendererService from 'js/pca0RendererService';
import uwPropertyService from 'js/uwPropertyService';
import _ from 'lodash';

/**
 *   Export APIs section starts
 */
let exports = {};

/**
 * Util to clear the background color of input constraints grid header cells
 * @param {Array} newConstraints - list of constraint UIDs
 */
export let cleanConstraintsHeaderCells = ( newConstraints ) => {
    newConstraints.forEach( newConstraint => {
        pca0RendererService.uncolorifyHeaderCell(
            newConstraint.propertyDisplayName, // titleName
            pca0Constants.AW_CFG_GRID_HEADER_CELL_HIGHLIGHT_NOTIFY, // color className
            veConstants.GRID_CONSTANTS.TOP_CONSTRAINTS_GRID // grid id
        );
    } );
};

/**
 * Util to highlight the background color of constraints grid header cell
 * @param {Object} vmVariabilityProps - atomic data <variabilityProps>
 */
export let colorifyHeaderCells = ( vmVariabilityProps ) => {
    let variabilityProps = { ...vmVariabilityProps.getValue() };
    variabilityProps.newConstraints.forEach( newConstraint => {
        pca0RendererService.colorifyHeaderCell(
            newConstraint.propertyDisplayName, // titleName
            pca0Constants.AW_CFG_GRID_HEADER_CELL_HIGHLIGHT_NOTIFY, // color className
            veConstants.GRID_CONSTANTS.TOP_CONSTRAINTS_GRID // grid id
        );
    } );
};

/**
 * Initialize Column Header properties when Column Object is being created.
 * Return Property Information container for the Column header: constraintType and tooltip details
 * @param {AwTableColumnInfo} column The Column Object whose header must be initialized
 * @returns {Object} column header properties container
 */
export let initializeGridHeader = column => {
    let constraintType = {};
    if( column.isTreeNavigation || column.isSplitColumn || _.isUndefined( column.props ) ) {
        return {};
    }

    // Constraint type structure (to set correct color style)
    if( !_.isUndefined( column.props[ veConstants.GRID_CONSTANTS.CONSTRAINTS_PROP_INFO_NODES.TYPE_NODE_UID ] ) ) {
        constraintType = { ...column.props[ veConstants.GRID_CONSTANTS.CONSTRAINTS_PROP_INFO_NODES.TYPE_NODE_UID ] };

        // For Matrix Rule, do not display constraint Type as lon as a dedicated tab is for Matrix Rule authoring
        if( constraintType.parentAbstractClass === veConstants.CFG_OBJECT_TYPES.ABS_MATRIX_RULE ) {
            constraintType.propDisplayValue = '';
        }
    }
    let tooltipInfo = exports.buildTopGridHeaderTooltipDetails( column );
    return { constraintType, tooltipInfo };
};

/**
 * Populate fields to build/render Extended Tooltip for Top Grid column header cells
 * @param {AwTableColumnInfo} column The Column Object whose extendedTooltip must be initialized
 * @return {Object} data container to initialize Extended Tooltip component for column
 */
export let buildTopGridHeaderTooltipDetails = ( column ) => {
    // No extended tooltip is supported for 'Variability Content', split columns and additional property columns from COTS file
    if( column.isTreeNavigation || column.isSplitColumn || _.isUndefined( column.props ) ) {
        return {};
    }
    let tooltipIconUrl = getBaseUrlPath() + '/image/indicatorInfo16.svg';
    let extTooltipDetails = {
        legendType: 'ConstraintsGridHeaderTooltip',
        legendItems: []
    };
    let configContext = appCtxService.getCtx( veConstants.CONFIG_CONTEXT_KEY );
    let showTooltip = !configContext.showPropsInfoInGrid;
    if( showTooltip ) {
        Object.entries( column.props ).forEach( ( [ propKey, propValue ] ) => {
            if( !propValue.isPropertyNotFromCots ) {
                let propertyDisplayName = propValue.propDisplayName;
                let vmProp = uwPropertyService.createViewModelProperty(
                    propKey, // propertyName
                    propertyDisplayName, // propertyDisplayName
                    'STRING', // dataType
                    propValue.propDisplayValue, // dbValue
                    [ propValue.propDisplayValue ] // displayValuesIn
                );

                vmProp.fielddata = {
                    propertyDisplayName: propertyDisplayName,
                    uiValue: propValue.propDisplayValue
                };
                extTooltipDetails.legendItems.push( vmProp );
            }
        } );
    }

    const {
        expressionNonGridableTooltipDetails, // The formula details of non-gridable tooltip
        showExpressionNonGridableTooltip // boolean to indicate if the non gridable tooltip should be shown
    } = pca0RendererService.createExpressionNonGridableTooltipInfoIfApplicable( column );

    return { showTooltip, tooltipIconUrl, extTooltipDetails, expressionNonGridableTooltipDetails, showExpressionNonGridableTooltip };
};


export default exports = {
    cleanConstraintsHeaderCells,
    colorifyHeaderCells,
    initializeGridHeader,
    buildTopGridHeaderTooltipDetails
};
