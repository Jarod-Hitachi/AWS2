// Copyright (c) 2022 Siemens


/*eslint-disable jsx-a11y/click-events-have-key-events*/
/*eslint-disable jsx-a11y/no-static-element-interactions*/
/*eslint-disable jsx-a11y/anchor-is-valid*/
/* eslint-disable new-cap */

/**
 * This is a service file for text category
 *
 * @module js/AwFilterCategoryProximityFilterService
 */

import _ from 'lodash';
import appCtxService from 'js/appCtxService';
import AwProximityLink from 'viewmodel/AwProximityLinkViewModel';
import eventBus from 'js/eventBus';
import { ExtendedTooltip } from 'js/hocCollection';
import localeSvc from 'js/localeService';

var exports = {};

const AwProximityLinkHOC = ExtendedTooltip( AwProximityLink );

export const awFilterCategoryProximityFilterRenderFunction = ( props ) => {
    let { ...prop } = props;
    let { category } = prop;
    let spaceBetweenEachFilter = 'aw-subset-spatialFilterInBetweenSpace aw-link aw-base-normal';

    const handleKeyUp = ( event ) =>{
        if( event && event.which === 13 && category.categoryType === 'Proximity' ) {
            openProximityCategoryPanel();
        } else if( event && event.which === 13 && category.categoryType === 'Partition' ) {
            openPartitionCategoryPanel();
        }
    };

    /*
    * Wrapper method for returning the react element comprises from AwFilterCategoryContents
    * @param {Object} eachFilter filter value
    * @param {Integer} index index value
    * @returns React element
    */
    const openProximityCategoryPanel = () => {
        var panelName = category.internalName + 'Widget';
        // recipeOperator is saved on occmgmtContext
        var contextKey = appCtxService.getCtx( 'aceActiveContext.key' );
        var categoryLogic = appCtxService.getCtx( contextKey + '.recipeOperator' );
        //Open the sub panel to set the recipe input
        var eventData = {
            nextActiveView: panelName,
            recipeOperator: categoryLogic
        };
        eventBus.publish( 'occmgmt4gf.updateSubsetSharedDataForPanelNavigation', eventData );
    };

    const openPartitionCategoryPanel = () => {
        let displayString = populateHeaderTitle( category );
        var eventData = {
            partitionScheme: category,
            popupTitle: displayString
        };
        eventBus.publish( 'openPartitionHierarchyPopupEvent', eventData );
    };

    /**
     * Populate the header title with the Partition Scheme name.
     *
     * @param {Object} partitionScheme - Partition Scheme for which the popup is opened
     */
    const populateHeaderTitle = function( partitionScheme ) {
        var resource = 'Occmgmt4GFMessages';
        var localTextBundle = localeSvc.getLoadedText( resource );
        var message = localTextBundle.openSchemeLabel;

        const dispName  = partitionScheme.displayName;
        if( dispName && dispName.length > 0 ) {
            message = message.replace( '{0}', partitionScheme.displayName );
        }
        return message;
    };

    var tooltip;
    if( category.internalName === 'Proximity' ) {
        tooltip = 'ProximityTooltip';
    }

    if( category.categoryType === 'Proximity' ) {
        return (
            <div onKeyUp={handleKeyUp} className={spaceBetweenEachFilter} key={_.uniqueId()} onClick={openProximityCategoryPanel}>
                <AwProximityLinkHOC category={category}
                    extendedTooltip={tooltip}
                    extendedTooltipOptions={{ placement: 'right' }}>
                </AwProximityLinkHOC>
            </div>
        );
    } else if( category.categoryType === 'Partition' ) {
        return (
            <div onKeyUp={handleKeyUp} className={spaceBetweenEachFilter} key={_.uniqueId()} onClick={openPartitionCategoryPanel}>
                <AwProximityLinkHOC category={category}
                    extendedTooltip={tooltip}
                    extendedTooltipOptions={{ placement: 'right' }}>
                </AwProximityLinkHOC>
            </div>
        );
    }
};

export default exports = {
    awFilterCategoryProximityFilterRenderFunction
};


