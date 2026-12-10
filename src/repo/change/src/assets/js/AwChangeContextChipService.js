import AwPopupWrapper from 'viewmodel/AwPopupWrapperViewModel';
import AwChip from 'viewmodel/AwChipViewModel';
import { ExtendedTooltip } from 'js/hocCollection';
const AwChipExtendedTooltip = ExtendedTooltip( AwChip );

export const awChangeContextChipRenderFunction = ( props ) => {
    /**
     * render function for revisionRule
     * @param {Object} props - Properties of the component.
     * @returns {JSX.Element} - React component.
     */

    const { viewModel } = props;
    const { actions, conditions, data, ctx, i18n } = viewModel;
    let btnRender = null;
    let displayStr = i18n.noChangeTitle;
    let titleStr = ctx?.userSession?.props?.cm0GlobalChangeContext?.displayValues[0];
    if ( titleStr ) {
        displayStr = titleStr;
    }

    if ( conditions.highlightContext ) {
        btnRender = <AwChipExtendedTooltip className='sw-sessionControls-element sw-changeContext-chip' chip={{
            chipType: data.clickableChipActivate.chipType,
            iconId: data.clickableChipActivate.iconId,
            buttonType: data.clickableChipActivate.buttonType,
            labelDisplayName: displayStr,
            labelInternalName: displayStr,
            uiIconTitle: 'Checking' }}
        action={actions.displayPopup}
        extendedTooltip={data.showTooltip}
        extTooltipData={data}></AwChipExtendedTooltip>;
    }else if ( conditions.normalContext  ) {
        btnRender = <AwChipExtendedTooltip className='sw-sessionControls-element sw-changeContext-chip' chip={{
            chipType: data.clickableChipNormal.chipType,
            iconId: data.clickableChipNormal.iconId,
            buttonType: data.clickableChipNormal.buttonType,
            labelDisplayName: displayStr,
            labelInternalName: displayStr,
            uiIconTitle: 'Checking' }}
        action={actions.displayPopup}
        extendedTooltip={data.showTooltip}
        extTooltipData={data}></AwChipExtendedTooltip>;
    }

    return (
        <AwPopupWrapper popup={actions.displayPopup}>
            {btnRender}
        </AwPopupWrapper>
    );
};
