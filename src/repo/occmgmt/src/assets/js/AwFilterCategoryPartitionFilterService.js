// Copyright (c) 2023 Siemens
/*eslint-disable jsx-a11y/click-events-have-key-events*/
/*eslint-disable jsx-a11y/no-static-element-interactions*/

/* eslint-disable new-cap */

/**
 * This is a service file for Partition category
 *
 * @module js/AwFilterCategoryPartitionFilterService
 */
import eventBus from 'js/eventBus';
import AwIcon from 'viewmodel/AwIconViewModel';
import { VisibleWhen } from 'js/hocCollection';
import AwPartitionLink from 'viewmodel/AwPartitionLinkViewModel';
import { ExtendedTooltip } from 'js/hocCollection';
import _ from 'lodash';
import appCtxService from 'js/appCtxService';
import recipeHandler from 'js/recipeHandler';
import localeService from 'js/localeService';

var exports = {};

const AwPartitionLinkHOC = ExtendedTooltip( AwPartitionLink );
const AwIconVisibleWhen = VisibleWhen( AwIcon );
const _categoryInternalName = 'PartitionScheme';

export const awFilterCategoryPartitionFilterRenderFunction = ( props ) => {
    let { ...prop } = props;
    let { category } = prop;
    let spaceBetweenEachFilter = 'aw-partition-filterInBetweenSpace aw-link';
    let viewKey = appCtxService.ctx.aceActiveContext.key;
    let filterValues = category.filterValues;

    let currentRecipes = [];
    let transientRecipeInfo = recipeHandler.getTransientRecipeInfo( viewKey );
    if( transientRecipeInfo[1] !== undefined ) {
        currentRecipes = transientRecipeInfo[1];
    }

    //The internal name for partition Scheme category is in English.
    //But on wide panel we have to show the name in local language the header section.
    let partitionI18nResource = 'OccmgmtPartitionMessages';
    let partitionI18nResourceBundle = localeService.getLoadedText( partitionI18nResource );
    let schemeNameInLocale = partitionI18nResourceBundle.PartitionScheme;

    const checkPartitionSchemesInTransientRecipe = function( filter ) {
        let schemeFacet = _.filter( currentRecipes, function( currentRecipe ) {
            return currentRecipe.criteriaOperatorType !== 'Clear' && currentRecipe.criteriaValues[0] === filter.internalName;
        } );
        if( schemeFacet && schemeFacet.length > 0 ) {
            filter.selected.value = true;
        }
    };

    /*
      * Wrapper method for returning the react element comprises from AwFilterCategoryContents
      * @param {Object} eachFilter filter value
      * @returns React element
      */
    const getFilterCategoryContents = ( filter ) => {
        const openPartitionCategoryPanel = ( event ) => {
            let panelName = 'PartitionHierarchySubPanel';
            let categoryLogic = category.excludeCategory ? 'Exclude' : 'Filter';
            let selectedSchemeName = event.currentTarget.innerText;
            let selectedScheme = {};

            for( let i = 0; i < category.filterValues.length;  ++i ) {
                if(  selectedSchemeName === category.filterValues[i].name ) {
                    selectedScheme = category.filterValues[i];
                    selectedScheme.categoryName = schemeNameInLocale;
                }
            }
            //Open the sub panel to set the recipe input
            let eventData = {
                nextActiveView: panelName,
                recipeOperator: categoryLogic,
                selectedObj: selectedScheme

            };
            eventBus.publish( 'awb0.updateDiscoverySharedDataForPanelNavigation', eventData );
        };

        checkPartitionSchemesInTransientRecipe( filter );

        if( filter.categoryName === _categoryInternalName ) {
            return (
                <div className={spaceBetweenEachFilter} key={_.uniqueId()} onClick={openPartitionCategoryPanel}>
                    <AwIconVisibleWhen visibleWhen={( filter.selected && filter.selected.value )} className='aw-scheme-selectIcon' iconId='indicatorApprovedPass'></AwIconVisibleWhen>
                    <AwPartitionLinkHOC filter={filter} category={category}
                        extendedTooltip='PartitionToolTip'
                        extTooltipData={filter}
                        extendedTooltipContext={filter}
                        extendedTooltipOptions={{ placement: 'right' }}>
                    </AwPartitionLinkHOC>
                </div>
            );
        }
    };

    /*
      * Following method builds list of react element from given list of filter values
      * @param {Object} filterValues List of filter values
      * @returns React element
      */
    const getRow = ( filterValues ) =>{
        let filterRows = [];
        if( filterValues && filterValues.length > 0 ) {
            filterRows = filterValues.map( ( filter ) => getFilterCategoryContents( filter ) );
        }
        return filterRows;
    };

    return (
        <div>
            {
                getRow( filterValues )
            }
        </div>
    );
};

export default exports = {
    awFilterCategoryPartitionFilterRenderFunction
};

