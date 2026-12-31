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
    <div id="regist" class="qz-page qz-regist" v-cloak>
      <main class="qz-main">
        <section class="qz-card">
          <h2>注册{{commonData.website_name}}账号</h2>
          <p class="qz-sub">使用手机号或邮箱创建客户中心账号</p>

          <!-- 手机 / 邮箱 -->
          <div class="qz-tabs">
            <div class="qz-tab" v-if="commonData.register_email == 1" :class="{active: isEmailOrPhone}"
              @click="changeType(true)">{{ lang.login_email }}</div>
            <div class="qz-tab" v-if="commonData.register_phone == 1" :class="{active: !isEmailOrPhone}"
              @click="changeType(false)">{{ lang.login_phone }}</div>
          </div>

          <div class="form-main" v-if="commonData.register_email == 1 || commonData.register_phone == 1">
            <!-- 账号 -->
            <div class="qz-field">
              <label class="qz-label"><span class="qz-req">*</span>{{ isEmailOrPhone ? lang.login_email : lang.login_phone }}</label>
              <input type="password" class="empty-input">
              <el-input v-if="isEmailOrPhone" v-model="formData.email" :placeholder="lang.login_email"></el-input>
              <el-input v-else v-model="formData.phone" :placeholder="lang.login_phone">
                <el-select filterable slot="prepend" v-model="formData.countryCode">
                  <el-option v-for="item in countryList" :key="item.name" :value="item.phone_code"
                    :label="'+' + item.phone_code">+{{item.phone_code}} {{item.name_zh}}</el-option>
                </el-select>
              </el-input>
            </div>

            <!-- 验证码 -->
            <div class="qz-field" v-if="(commonData.code_client_phone_register == 1 && !isEmailOrPhone) || (commonData.code_client_email_register == 1 && isEmailOrPhone)">
              <label class="qz-label"><span class="qz-req">*</span>{{ isEmailOrPhone ? lang.email_code : lang.login_phone_code }}</label>
              <div class="qz-code-row" v-if="!isEmailOrPhone">
                <el-input v-model="formData.phoneCode" :placeholder="lang.login_phone_code"></el-input>
                <count-down-button ref="phoneCodebtn" @click.native="sendPhoneCode" :loading="phoneCodeLoading"
                  my-class="code-btn"></count-down-button>
              </div>
              <div class="qz-code-row" v-else>
                <el-input v-model="formData.emailCode" :placeholder="lang.email_code"></el-input>
                <count-down-button ref="emailCodebtn" @click.native="sendEmailCode" my-class="code-btn"
                  :loading="emailCodeLoading"></count-down-button>
              </div>
            </div>

            <!-- 姓名/昵称 -->
            <div class="qz-field">
              <label class="qz-label">姓名/昵称</label>
              <el-input v-model="formData.username" placeholder="可选"></el-input>
            </div>

            <!-- 密码 -->
            <div class="qz-field password-form-item">
              <label class="qz-label"><span class="qz-req">*</span>设置密码</label>
              <el-input :placeholder="lang.tip1" v-model="formData.password" type="password"
                @focus="passwordFocused = true" @blur="passwordFocused = false"></el-input>
              <div class="password-rule-popover" v-if="showStrongPasswordRule">
                <div class="password-rule-title">{{passwordRuleTitle}}</div>
                <div class="password-rule-item" :class="{'is-pass': item.passed}" v-for="item in passwordRuleItems"
                  :key="item.key">
                  <i :class="item.passed ? 'el-icon-success' : 'el-icon-circle-check'"></i>
                  <span>{{item.text}}</span>
                </div>
              </div>
            </div>

            <div class="qz-field">
              <label class="qz-label"><span class="qz-req">*</span>确认密码</label>
              <el-input :placeholder="lang.tip2" v-model="formData.repassword" type="password"></el-input>
            </div>

            <el-form :model="ruleForm" ref="ruleForm" :rules="rules" label-position="top" class="custom-form"
              v-plugin="'ClientCustomField'">
              <el-form-item :prop="item.id + ''" :label="item.name" v-for="item in customFieldList" :key="item.id">
                <el-select v-model="ruleForm[item.id]" :placeholder="item.description" v-if="item.type === 'dropdown'">
                  <el-option :label="items" :value="items" v-for="(items,indexs) in item.options" :key="indexs"></el-option>
                </el-select>
                <el-checkbox true-label="1" false-label="0" :label="item.name" v-model="ruleForm[item.id]"
                  v-else-if="item.type === 'tickbox'">
                  {{item.description}}
                </el-checkbox>
                <el-input :placeholder="item.description" v-model="ruleForm[item.id]"
                  v-else-if="item.type === 'dropdown_text'">
                  <el-select v-model="item.select_select" slot="prepend" style="width: 1.3rem;">
                    <el-option :label="items" :value="items" v-for="(items,indexs) in item.options" :key="indexs"></el-option>
                  </el-select>
                </el-input>
                <el-input type="textarea" v-model="ruleForm[item.id]" v-else-if="item.type === 'textarea'"
                  :placeholder="item.description"></el-input>
                <el-input v-model="ruleForm[item.id]" :placeholder="item.description" v-else></el-input>
              </el-form-item>
            </el-form>

            <div class="qz-agree">
              <el-checkbox v-model="checked" class="check-div"></el-checkbox>
              <span @click="checked = !checked">{{ lang.tip3 }}<a @click.stop="goHelpUrl('terms_service_url')">{{
                  lang.read_service }}</a>{{ lang.read_and }}<a
                  @click.stop="goHelpUrl('terms_privacy_url')">{{ lang.read_privacy }}</a></span>
            </div>

            <template v-if="showSale">
              <div class="qz-agree">
                <el-checkbox v-model="checked1">{{lang.tip4}}</el-checkbox>
              </div>
              <template v-if="checked1">
                <div class="qz-field">
                  <el-input :placeholder="lang.tip5" v-model="customfield.sale_number"
                    v-if="register_select_sale == 0"></el-input>
                  <el-select v-model="customfield.sale_number" filterable v-else style="width: 100%;">
                    <el-option :label="item.name" :value="item.sale_number" v-for="(item,index) in salesList"
                      :key="item.sale_number"></el-option>
                  </el-select>
                </div>
              </template>
            </template>

            <div class="qz-error" v-if="errorText.length !== 0">
              <el-alert :title="errorText" type="error" show-icon :closable="false"></el-alert>
            </div>

            <el-button type="primary" class="qz-submit" @click="doRegist">{{ lang.regist_to_login }}</el-button>

            <div class="qz-switch">
              {{ lang.regist_yes_account }}<a @click="toLogin">{{ lang.regist_login_text }}</a>
            </div>
          </div>
        </section>
      </main>

      <footer class="qz-footer">{{commonData.copyright_info || commonData.website_name}}</footer>

      <!-- 验证码 -->
      <captcha-dialog ref="captcha" :is-show-captcha="isShowCaptcha" captcha-id="regist-captcha"
        @get-captcha-data="getData" @captcha-cancel="captchaCancel"></captcha-dialog>
    </div>
  </div>

  <!-- =======页面独有======= -->
  <script src="/{$template_catalog}/template/{$themes}/components/countDownButton/countDownButton.js"></script>
  <script src="/{$template_catalog}/template/{$themes}/js/common/crypto-js.min.js"></script>
  <script src="/{$template_catalog}/template/{$themes}/js/common/jquery.mini.js"></script>
  <script src="/{$template_catalog}/template/{$themes}/components/captchaDialog/captchaDialog.js"></script>
  <script src="/common/passwordStrength.js"></script>
  <script src="/{$template_catalog}/template/{$themes}/js/regist.js"></script>
  {include file="footer"}
