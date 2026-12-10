
// Copyright (c) 2026 HSS
/**
 * @module js/costeditUtils
 *
 * Exports:
 *  - copyStrToInt(input)
 */

import { getBaseUrlPath } from 'app';
import _ from 'lodash';
import $ from 'jquery';
import cdm from 'soa/kernel/clientDataModel';
import cfgSvc from 'js/configurationService';
import appCtxSvc from 'js/appCtxService';
import uwPropertySvc from 'js/uwPropertyService';
import modelPropSvc from 'js/modelPropertyService';
import viewModelObjectService from 'js/viewModelObjectService';
import editHandlerService from 'js/editHandlerService';


var exports = {};


export function setCurrencyValue( input ) {

    console.log( 'input=', input );

    const myr = String(
        input?.data?.awc_cer_MYR?.dbValue ?? ''
    ).trim();

    const usd = String(
        input?.data?.awc_cer_USD?.dbValue ?? ''
    ).trim();

    const jpy = String(
        input?.data?.awc_cer_JPY?.dbValue ?? ''
    ).trim();

    const thb = String(
        input?.data?.awc_cer_THB?.dbValue ?? ''
    ).trim();

    const idr = String(
        input?.data?.awc_cer_IDR?.dbValue ?? ''
    ).trim();

    const sgd = String(
        input?.data?.awc_cer_SGD?.dbValue ?? ''
    ).trim();

    const cny = String(
        input?.data?.awc_cer_CNY?.dbValue ?? ''
    ).trim();

    const eur = String(
        input?.data?.awc_cer_EUR?.dbValue ?? ''
    ).trim();

    const krw = String(
        input?.data?.awc_cer_KRW?.dbValue ?? ''
    ).trim();

    const php = String(
        input?.data?.awc_cer_PHP?.dbValue ?? ''
    ).trim();

    const inr = String(
        input?.data?.awc_cer_INR?.dbValue ?? ''
    ).trim();

    const vnd = String(
        input?.data?.awc_cer_VND?.dbValue ?? ''
    ).trim();

    const twd = String(
        input?.data?.awc_cer_TWD?.dbValue ?? ''
    ).trim();

    console.log( 'awc_cer_MYR=', myr );
    console.log( 'awc_cer_USD=', usd );
    console.log( 'awc_cer_JPY=', jpy );
    console.log( 'awc_cer_THB=', thb );
    console.log( 'awc_cer_IDR=', idr );
    console.log( 'awc_cer_SGD=', sgd );
    console.log( 'awc_cer_CNY=', cny );
    console.log( 'awc_cer_EUR=', eur );
    console.log( 'awc_cer_KRW=', krw );
    console.log( 'awc_cer_PHP=', php );
    console.log( 'awc_cer_INR=', inr );
    console.log( 'awc_cer_VND=', vnd );
    console.log( 'awc_cer_TWD=', twd );

    return {
        myr: myr,
        usd: usd,
        jpy: jpy,
        thb: thb,
        idr: idr,
        sgd: sgd,
        cny: cny,
        eur: eur,
        krw: krw,
        php: php,
        inr: inr,
        vnd: vnd,
        twd: twd
    };
}

export default {
    setCurrencyValue
};

