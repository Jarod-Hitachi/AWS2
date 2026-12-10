// Copyright (c) 2020 Siemens

/**
 * @module js/VariantMatrixHeaderRenderingService
 */

import variantMatrixTable2HeaderService from 'js/variantMatrixTable2HeaderService';
import { getBaseUrlPath } from 'app';
import appCtxSvc from 'js/appCtxService';


/*
 * This function helps to show variant header's and release flag with tool tip in vartical layout.
   @param {Object} containerElement  containerElement
 * @param {String} columnField The parent UID
 *  @param {String[]} tooltip Tool tip will show all the the release status
 * @param {Object[]} columns The Columns for the table
 */

export let showcaseCustomHeaderRender = function (containerElement, columnField, tooltip, column) {
    var headerContent = document.createElement('div');
    headerContent.classList.add('vertical-header-container');

    if(appCtxSvc.getCtx('SkuColumMovingEnabled')) {
        containerElement.style.borderRight = '1.7px dashed #2e2c2c';
        containerElement.style.borderRightColor = '#005f87';
        containerElement.style.paddingRight = '25px';
        headerContent.style.height = '200px'
    }

    var labelText = document.createElement('div');
    labelText.textContent = column.displayName;
    labelText.classList.add('aw-splm-tableHeaderCellLabel');
    labelText.classList.add('vertical-header-template-example');
    labelText.classList.add(column.name);
    headerContent.appendChild(labelText);
    var cellImg = document.createElement('img');
    cellImg.className = 'vm-release-flag-indicator';
    containerElement.appendChild(headerContent);
    var latestReleaseStatus;
    var latestReleaseFlag;
    var releaseObjesctStatuses;
    var skuHeaderVMOs = variantMatrixTable2HeaderService.getTable2HearderInfo();
    for (var i = 0; i < skuHeaderVMOs.length; i++) {
        var skuHeaderVMOUid = skuHeaderVMOs[i].field
        if (skuHeaderVMOUid == columnField) {
            releaseObjesctStatuses = skuHeaderVMOs[i].colObj.props.awb0ArchetypeRevRelStatus.uiValues;
            let numOfReleaseFlags = releaseObjesctStatuses.length;
            if (numOfReleaseFlags !== 0) {
                latestReleaseStatus = releaseObjesctStatuses[numOfReleaseFlags - 1];
                latestReleaseFlag = getLatestReleaseFlag(latestReleaseStatus)
                cellImg.title = releaseObjesctStatuses.join('\r\n');
                cellImg.src = latestReleaseFlag;
                cellImg.alt = releaseObjesctStatuses.join('\r\n');
                containerElement.appendChild(cellImg);
            }
            break;
        }
    }
};

/*
 * Customer can add thier own release status flag for custom release status in switch case
 * @param {String} releaseStatusName  Latest Release status name.
 * @returns {String} imagePath Latest Release Status Image
 */
export let getLatestReleaseFlag = function (releaseStatusName) {
    let imagePath = getBaseUrlPath() + '/image/';
    switch (releaseStatusName) {
        case 'Approved':
            imagePath += 'indicatorReleasedApproved16.svg';
            break;
        case 'TCM Released':
            imagePath += 'indicatorReleasedTCMReleased16.svg';
            break;
        case 'Created':
            imagePath += 'indicatorFlagWhite16.svg';
            break;
        case 'Vm0Created':
            imagePath += 'indicatorFlagWhite16.svg';
            break;
        case 'Pending':
        case 'Approval Pending':
        case 'Vm0ApprovalPending':
            imagePath += 'indicatorReleasedPending16.svg';
            break;
        case 'Obsolete':
            imagePath += 'indicatorReleasedObsolete16.svg';
            break;
        case 'Rejected':
            imagePath += 'indicatorReleasedRejected16.svg';
            break;
        case 'PlanningSyncState':
            imagePath += 'indicatorReleasedPlanningSyncState16.svg';
            break;
        case 'TC Baselined':
        case 'Baseline':
            imagePath += 'indicatorReleasedTCBaselined16.svg';
            break;
        case 'Validation':
            imagePath += 'indicatorReleasedValidation16.svg';
            break;
        case 'In Review':
            imagePath += 'indicatorReadOnly16.svg';
            break;
        case 'Draft':
            imagePath += 'indicatorDraft16.svg';
            break;
        case '0':
            imagePath += 'indicatorStatus0Flag16.svg';
            break;
        case '10':
            imagePath += 'indicatorStatus10Flag16.svg';
            break;
        case '20':
            imagePath += 'indicatorStatus20Flag16.svg';
            break;
        case '30':
            imagePath += 'indicatorStatus30Flag16.svg';
            break;
        case '40':
            imagePath += 'indicatorStatus40Flag16.svg';
            break;
        case '50':
            imagePath += 'indicatorStatus50Flag16.svg';
            break;
        case '60':
            imagePath += 'indicatorStatus60Flag16.svg';
            break;
        case '70':
            imagePath += 'indicatorStatus70Flag16.svg';
            break;
        case '80':
            imagePath += 'indicatorStatus80Flag16.svg';
            break;
        case '90':
            imagePath += 'indicatorStatus90Flag16.svg';
            break;
        default:
            imagePath += 'indicatorReleased16.svg';
    }
    return imagePath;
};

export default {
    showcaseCustomHeaderRender,
    getLatestReleaseFlag
};
