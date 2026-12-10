// Copyright (c) 2024 Siemens

/**
 * Helper service for pca0FilterCategoryContent
 * Wrapper for the AwFilterCategoryStringFilter component
 *
 * @module js/pca0FilterCategoryContentService
 */

import AwFilterCategoryStringFilter from 'viewmodel/AwFilterCategoryStringFilterViewModel';
import pca0ConstraintsFilterService from 'js/pca0ConstraintsFilterService';

/**
 * Rendering method, gets triggered every time the props change
 *
 * @param {Object} props - props
 * @returns {Object} - Returns view
 */
export const pca0FilterCategoryContentRenderFunction = ( props ) => {
    const {
        fields,
        category,
        subPanelContext
    } = props;

    // Call back action triggered when filter facet check-box selection changes
    // This call back method updates the active filters and filter chips information
    // @param filter - selected filter
    // @param category - category for which filter is selected
    const selectFilterCallBackAction = ( filter, category ) => {
        pca0ConstraintsFilterService.updateSearchStateAfterFilterAction( filter, category, subPanelContext.searchState );
    };

    // Facet search text box is shown when the facets for filter category are greater than the default count category
    // This call back action is executed when we enter the facet search string in text boc
    // @param filter - selected filter
    // @param category - category for which filter is selected
    const facetCallBackAction = ( filter, category ) => {
        // Do nothing
    };

    return (
        <AwFilterCategoryStringFilter
            category={category}
            selectFilterAction={selectFilterCallBackAction}
            facetAction={facetCallBackAction}
            noResultsFoundLabel={fields.noResultsFoundLabel}
            moreLinkProp={fields.moreLinkProp}
            lessLinkProp={fields.lessLinkProp}
            advanceSearchLinkProp={fields.advanceSearchLinkProp}
        >
        </AwFilterCategoryStringFilter>
    );
};
