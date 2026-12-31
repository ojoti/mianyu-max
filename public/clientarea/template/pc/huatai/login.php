{include file="header"}
<link rel="stylesheet" href="/{$template_catalog}/template/{$themes}/css/qz-auth.css?v=ht20261023" />
<style>
  [v-cloak] { display: none !important; }
</style>
</head>

<body>
  <div id="mainLoading">
    <div class="ddr ddr1"></div>
    <div class="ddr ddr2"></div>
    <div class="ddr ddr3"></div>
    <div class="ddr ddr4"></div>
    <div class="ddr ddr5"></div>
  </div>

  <div class="template">
    <div id="login" class="qz-page qz-login" v-cloak>
      <!-- 顶栏 -->
      <header class="qz-header">
        <a class="qz-brand" href="/">
          <img v-if="commonData.official_website_logo || commonData.system_logo"
               :src="commonData.official_website_logo || commonData.system_logo" :alt="commonData.website_name || '首页'">
          <span v-else>{{commonData.website_name || '首页'}}</span>
        </a>
        <div class="qz-header-right">
          <div class="qz-lang" v-if="commonData.lang_list && commonData.lang_list.length > 1">
            <span v-for="item in commonData.lang_list" :key="item.display_lang"
              :class="{active: item.display_lang == seletcLang}" @click="changeLang(item.display_lang)">
              {{item.display_name}}
            </span>
          </div>
          <a class="qz-ghost-btn" v-if="commonData.login_register_redirect_show"
            :href="commonData.login_register_redirect_url"
            :target="commonData.login_register_redirect_blank ? '_blank' : '_self'">
            {{commonData.login_register_redirect_text}}
          </a>
        </div>
      </header>

      <!-- 主体：左介绍 + 右登录卡 -->
      <main class="qz-main">
        <section class="qz-intro">
          <div class="qz-eyebrow">{{commonData.website_name}}业务控制台</div>
          <h1>稳定上云，统一管理企业云资源</h1>
          <p class="qz-desc">从云服务器订购、订单管理到工单支持，集中处理资源、账单和服务流程。</p>
          <div class="qz-features">
            <div class="qz-feature">
              <i class="iconfont icon-a-7"></i>
              <h3>资源集中管理</h3>
              <p>统一查看实例、订单、账单和工单。</p>
            </div>
            <div class="qz-feature">
              <i class="iconfont icon-a-4"></i>
              <h3>快速交付</h3>
              <p>标准化订购流程，云资源快速开通。</p>
            </div>
            <div class="qz-feature">
              <i class="iconfont icon-a-18"></i>
              <h3>服务可追踪</h3>
              <p>公告、工单和账户消息清晰留痕。</p>
            </div>
          </div>
        </section>

        <section class="qz-panel">
          <div class="qz-panel-head">
            <h2>欢迎登录{{commonData.website_name}}</h2>
            <p>安全登录，开启云端服务</p>
          </div>

          <!-- 手机 / 邮箱 -->
          <div class="qz-tabs" v-if="!isShowQrCode">
            <div class="qz-tab" v-if="commonData.login_email_password == 1 && isPassOrCode"
              :class="{active: isEmailOrPhone}" @click="isEmailOrPhone = true">{{ lang.login_email }}</div>
            <div class="qz-tab" v-if="isShowPhoneType" :class="{active: !isEmailOrPhone}"
              @click="isEmailOrPhone = false">{{ lang.login_phone }}</div>
          </div>

          <!-- 密码 / 验证码 -->
          <div class="qz-seg" v-if="!isShowQrCode && isShowChangeTpyeBtn">
            <div class="qz-seg-item" :class="{active: isPassOrCode}"
              @click="!isPassOrCode && changeLoginType()">{{ lang.login_pass_login }}</div>
            <div class="qz-seg-item" :class="{active: !isPassOrCode}"
              @click="isPassOrCode && changeLoginType()">{{ lang.login_code_login }}</div>
          </div>

          <div class="qz-form" v-show="isLoadingFinish">
            <template v-if="!isShowQrCode">
              <div class="qz-field">
                <el-input v-if="isEmailOrPhone" v-model="formData.email"
                  :placeholder="lang.login_placeholder_pre + lang.login_email"></el-input>
                <el-input v-else v-model="formData.phone"
                  :placeholder="lang.login_placeholder_pre + lang.login_phone">
                  <el-select filterable slot="prepend" v-model="formData.countryCode">
                    <el-option v-for="item in countryList" :key="item.name" :value="item.phone_code"
                      :label="'+' + item.phone_code">+{{item.phone_code}} {{item.name_zh}}</el-option>
                  </el-select>
                </el-input>
              </div>

              <div class="qz-field" v-if="isShowPassLogin">
                <el-input type="password" v-model="formData.password" :placeholder="lang.login_pass"
                  show-password></el-input>
              </div>

              <div class="qz-field qz-code-row" v-if="isShowCodeLogin">
                <el-input v-model="formData.phoneCode" :placeholder="lang.login_phone_code"></el-input>
                <count-down-button ref="phoneCodebtn" @click.native="sendPhoneCode" my-class="code-btn"
                  :loading="phoneCodeLoading"></count-down-button>
              </div>

              <div class="qz-agree">
                <el-checkbox v-model="checked"></el-checkbox>
                <span @click="checked = !checked">{{ lang.login_read }}
                  <a @click.stop="goHelpUrl('terms_service_url')">{{lang.read_service}}</a>
                  {{ lang.read_and }}<a @click.stop="goHelpUrl('terms_privacy_url')">{{lang.read_privacy}}</a>
                </span>
                <a class="qz-forget" @click="toForget">{{ lang.login_forget }}</a>
              </div>

              <div class="qz-error" v-if="errorText.length !== 0">
                <el-alert :title="errorText" type="error" show-icon :closable="false"></el-alert>
              </div>

              <el-button type="primary" class="qz-submit" :loading="loginLoading" @click="doLogin">{{ lang.login }}
              </el-button>

              <div class="qz-switch"
                v-if="commonData.register_email == 1 || commonData.register_phone == 1">
                {{ lang.login_no_account }}<a @click="toRegist">{{ lang.login_regist_text }}</a>
              </div>

              <!-- 三方登录 -->
              <div class="qz-oauth" v-if="commonData.oauth && commonData.oauth.length > 0">
                <el-divider><span class="text">or</span></el-divider>
                <div class="login-type">
                  <div class="oauth-item" v-for="(item,index) in commonData.oauth" :key="index" @click="oauthLogin(item)">
                    <img :src="item.img" alt="" class="oauth-img" />
                  </div>
                </div>
              </div>
            </template>

            <!-- 扫码登录 -->
            <template v-if="isShowQrCode">
              <div class="qz-qr-box" v-if="!isShowWxSelectAccount">
                <div class="qr-box-img" v-loading="qrLoading">
                  <img @click="handelRefreshQrCode" v-if="qrCodeData.img_url" :src="qrCodeData.img_url" alt="">
                  <div class="qr-expire-time" v-if="qrCodeData.is_refresh" @click="getQrcode">
                    <i class="el-icon-refresh-right"></i>
                    <span>{{lang.login_text12 }}</span>
                  </div>
                </div>
                <div class="qz-qr-box-tips qr-box-tips">{{ lang.login_text11 }}</div>
              </div>
              <div class="qr-box-select-account" v-if="isShowWxSelectAccount">
                <div class="qr-box-back" @click="handelBackQr">
                  <i class="el-icon-back"></i>
                  {{lang.status_text2}}
                </div>
                <div class="qr-box-select-account-title">{{ lang.login_text13 }}</div>
                <el-radio-group v-model="selectClient" style="display: inline-flex;flex-wrap: wrap;row-gap: 15px;">
                  <el-radio :disabled="item.status !== 1" v-for="item in clientList" :key="item.id" :label="item.id">
                    {{item.username}}
                  </el-radio>
                </el-radio-group>
                <el-button type="primary" style="width: 100%;margin-top:16px;" :loading="selectClientLoading"
                  class="login-btn" @click="handleSelectClientLogin">{{ lang.login_text14 }}
                </el-button>
              </div>
            </template>
          </div>

          <!-- 扫码入口 -->
          <div class="qz-qr-entry" @click="handleQrCode" v-if="isShowWxScanLogin" :title="lang.login_text11">
            <svg t="1745561758296" viewBox="0 0 1024 1024" version="1.1" xmlns="http://www.w3.org/2000/svg"
              width="28" height="28">
              <path d="M92.16 92.16h276.48v275.626667h-0.853333L460.8 460.8V0H0l92.16 92.16z" fill="currentColor"></path>
              <path d="M294.4 166.4H166.4l128 128zM1024 0H563.2v460.8h460.8V0z m-92.16 367.786667h-276.48V92.16h276.48v275.626667z" fill="currentColor"></path>
              <path d="M729.6 166.4h128v128h-128zM1024 1024v-88.746667h-88.746667L1024 1024zM834.986667 756.053333v-100.266666H942.933333V563.2h-183.893333v96.853333h-98.986667l96 96zM655.36 563.2H563.2l92.16 92.16z" fill="currentColor"></path>
              <path d="M1024 834.133333v-178.346666h-81.066667v100.266666h-107.946666v78.933334l79.786666 79.786666v-80.64z" fill="currentColor"></path>
            </svg>
          </div>
        </section>
      </main>

      <footer class="qz-footer">{{commonData.copyright_info || commonData.website_name}}</footer>

      <!-- 安全验证 -->
      <security-verification ref="securityRef" @confirm="hadelSecurityConfirm"
        action-type="exception_login"></security-verification>
      <!-- 验证码 -->
      <captcha-dialog :is-show-captcha="isShowCaptcha" captcha-id="login-captcha" @get-captcha-data="getData"
        @captcha-cancel="captchaCancel" ref="captcha"></captcha-dialog>
    </div>
  </div>

  <!-- =======页面独有======= -->
  <script src="/{$template_catalog}/template/{$themes}/components/captchaDialog/captchaDialog.js"></script>
  <script src="/{$template_catalog}/template/{$themes}/components/countDownButton/countDownButton.js"></script>
  <script src="/{$template_catalog}/template/{$themes}/components/securityVerification/securityVerification.js"></script>
  <script src="/{$template_catalog}/template/{$themes}/js/common/crypto-js.min.js"></script>
  <script src="/{$template_catalog}/template/{$themes}/js/common/jquery.mini.js"></script>
  <script src="/{$template_catalog}/template/{$themes}/js/login.js?v=ht20261023"></script>
  {include file="footer"}
