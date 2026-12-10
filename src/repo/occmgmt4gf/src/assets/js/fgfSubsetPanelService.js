// Copyright 2022 Siemens Product Lifecycle Management Software Inc

import AwParseService from 'js/awParseService';
import AwPanelBody from 'viewmodel/AwPanelBodyViewModel';
import FgfSubsetRecipeChips from 'viewmodel/FgfSubsetRecipeChipsViewModel';
import AwFilterPanel from 'viewmodel/AwFilterPanelViewModel';
import AwIconButton from 'viewmodel/AwIconButtonViewModel';
import AwPanelFooter from 'viewmodel/AwPanelFooterViewModel';
import AwButton from 'viewmodel/AwButtonViewModel';
import AwI18n from 'viewmodel/AwI18nViewModel';
import AwSeparator from 'viewmodel/AwSeparatorViewModel';
import AwCommandPanel from 'viewmodel/AwCommandPanelViewModel';
import AwCommandBar from 'viewmodel/AwCommandBarViewModel';
import AwNavigatePanel from 'viewmodel/AwNavigatePanelViewModel';
import AwFlexColumn from 'viewmodel/AwFlexColumnViewModel';
import AwFlexRow from 'viewmodel/AwFlexRowViewModel';
import { EnableWhen } from 'js/hocCollection';

const AwButtonEnableWhen = EnableWhen( AwButton );

/**
 * render function for Awb0DiscoveryFilterCommandSubPanel
 * @param {*} props context for render function interpolation
 * @returns {JSX.Element} react component
 */
export const fgfSubsetPanelRenderFunction = ( props ) => {
    let subPanelContext = props.subPanelContext;
    let activeView = props.viewModel.atomicData.activeViewSharedData.activeView;
    let { viewModel: { data, dataProviders, dispatch, conditions, selectionModels, chartProviders, ports  }, ctx, actions, fields, i18n, formProp, viewPath  } = props;
    data = { ...data, dataProviders };
    if( subPanelContext && subPanelContext.fields ) {
        fields = { ...fields, ...subPanelContext.fields };
    }
    let hasRecipe = fields.recipeState && fields.recipeState.recipe && fields.recipeState.recipe.length > 0;

    let enableFilterButton = false;
    if( props.fields.searchState.categories !== undefined ) {
        props.fields.searchState.categories.forEach( ( category, key ) => {
            if( category.categoryType === 'Attribute' && category.filterValues[0].prop.dbValue !== '' ) {
                enableFilterButton = true;
            }
        } );
    }

    const selectFilterAction = ( filter, category ) => {
        dispatch( { path: 'data.filter', value: filter } );
        dispatch( { path: 'data.category', value: category } );
        actions.updateSearchStateAfterFilterAction();
    };

    const facetSearchAction = ( categoryForFacetSearchInput, category ) => {
        dispatch( { path: 'data.facetCategorySearchInput', value: categoryForFacetSearchInput } );
        dispatch( { path: 'data.facetCategory', value: category } );
        if( category.categoryType === 'Partition' && ( categoryForFacetSearchInput.facetSearchString === undefined || !category.expand ) ) {
            actions.updatePartitionSchemeFacet();
        } else{
            actions.performFacetSearch();
        }
    };


    return (
        < >
            <AwCommandPanel caption={i18n.subsetPanelName} context={subPanelContext}>
                <AwPanelBody>
                    { activeView === 'FgfSubset' &&  hasRecipe &&
                    <FgfSubsetRecipeChips recipeObject={fields.recipeState}>
                    </FgfSubsetRecipeChips>
                    }
                    { fields.recipeState && fields.recipeState.recipe && fields.recipeState.recipe.length > 0 && activeView === 'FgfSubset' &&
                    <AwSeparator></AwSeparator>
                    }
                    { fields.recipeState && fields.recipeState.recipe && fields.recipeState.recipe.length > 0 && activeView === 'FgfSubset' &&
                    !( props.subPanelContext.occContext.supportedFeatures.HideRecipeEditFeature_30 !== undefined && props.subPanelContext.occContext.supportedFeatures.HideRecipeEditFeature_30 === true ) &&
                    <AwCommandBar anchor='aw_SubsetFilterOpsCommandAnchor' alignment='HORIZONTAL' overflow='true'>
                    </AwCommandBar>
                    }
                    { fields.recipeState && fields.recipeState.recipe && fields.recipeState.recipe.length > 0 && activeView === 'FgfSubset' &&
                    <AwSeparator></AwSeparator>
                    }
                    {  activeView === 'FgfSubset' &&
                    <AwFilterPanel subPanelContext={AwParseService.instance( '{searchState:fields.searchState}' )( { props, data, fields, dataProviders, ctx, i18n, actions, subPanelContext, viewPath, conditions, formProp, dispatch, selectionModels, chartProviders, ports } )} selectFilterCallBack={selectFilterAction} stringFacetCallBack={facetSearchAction} >
                    </AwFilterPanel>
                    }

                    {  activeView === 'ProximityWidget' &&
                    <AwNavigatePanel title={fields.sharedData.proximityRecipeIndexToUpdate >= 0 ?  i18n.EditProximitySubPanel : i18n.ProximitySubPanel }
                        existWhen="activeView === 'ProximityWidget'"
                        prePanelId='FgfSubset' panelId='ProximityWidget'
                        subPanelContext={AwParseService.instance( '{sharedData:fields.sharedData}' )( { props, data, fields, dataProviders, ctx, i18n, actions, subPanelContext, viewPath, conditions, formProp, dispatch, selectionModels, chartProviders, ports } )}
                        activeViewSharedData={AwParseService.instance( '{activeViewSharedData:fields.activeViewSharedData}' )( { props, data, fields, dataProviders, ctx, i18n, actions, subPanelContext, viewPath, conditions, formProp, dispatch, selectionModels, chartProviders, ports } )}
                        occContext={AwParseService.instance( '{occContext:props.subPanelContext.occContext}' )( { props, data, fields, dataProviders, ctx, i18n, actions, subPanelContext, viewPath, conditions, formProp, dispatch, selectionModels, chartProviders, ports } )}
                        recipeState={AwParseService.instance( '{recipeState:fields.recipeState}' )( { props, data, fields, dataProviders, ctx, i18n, actions, subPanelContext, viewPath, conditions, formProp, dispatch, selectionModels, chartProviders, ports } )}
                        searchState={AwParseService.instance( '{searchState:fields.searchState}' )( { props, data, fields, dataProviders, ctx, i18n, actions, subPanelContext, viewPath, conditions, formProp, dispatch, selectionModels, chartProviders, ports } )}
                        action={actions.navigateBackTo4GSubsetPanel}>
                    </AwNavigatePanel>
                    }

                </AwPanelBody>
                { activeView === 'FgfSubset' &&
                <AwPanelFooter>
                    <br>
                    </br>
                    { fields.searchState && fields.searchState.categories && fields.searchState.categories.length > 0 && !props.viewModel.conditions.isSubset &&
                    <AwButtonEnableWhen size='auto' action={actions.saveUpdatedRecipeWithPWARefresh} enableWhen={enableFilterButton}>
                        <AwI18n>
                            {i18n.filterButtonTitle}
                        </AwI18n>
                    </AwButtonEnableWhen>
                    }
                    { fields.searchState && fields.searchState.categories && fields.searchState.categories.length > 0 && props.viewModel.conditions.isSubset &&
                    <AwButtonEnableWhen size='auto' action={actions.saveUpdatedRecipeWithoutPWARefresh} enableWhen={enableFilterButton}>
                        <AwI18n>
                            {i18n.updateRecipeButtonTitle}
                        </AwI18n>
                    </AwButtonEnableWhen>
                    }

                </AwPanelFooter>
                }
            </AwCommandPanel>
        </>
    );
};
