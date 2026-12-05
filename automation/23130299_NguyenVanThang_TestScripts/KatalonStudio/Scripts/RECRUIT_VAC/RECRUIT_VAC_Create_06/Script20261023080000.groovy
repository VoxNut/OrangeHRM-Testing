import recruitment.RecorderBridge
import recruitment.VacancyChecks

def runner = new RecorderBridge('RECRUIT_VAC_Create_06')
String whitespaceMarker = 'ASM10_V06_' + runner.namespaceToken
try {
    runner.step('setTimeout', '30000', '')
    runner.step('echo', 'START RECRUIT_VAC_Create_06 (original TC_RECRUIT_VAC_006)', '')
    runner.step('open', '/web/index.php/recruitment/viewJobVacancy', '')
    runner.step('waitForElementPresent', 'xpath=//button[normalize-space()=\'Add\']', '')
    runner.step('echo', 'SCREENSHOT_CHECKPOINT RECRUIT_VAC_Create_06_01_BEFORE_CREATE_ADD.png', '')
    runner.step('captureEntirePageScreenshot', 'RECRUIT_VAC_Create_06_01_BEFORE_CREATE_ADD.png', '')
    runner.step('click', 'xpath=//button[normalize-space()=\'Add\']', '')
    runner.step('waitForElementPresent', 'xpath=//h6[normalize-space()=\'Add Vacancy\']', '')
    runner.step('click', 'xpath=//label[normalize-space()=\'Job Title\']/ancestor::div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-input-group \')][1]//div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-select-text-input \')]', '')
    runner.step('waitForElementPresent', 'xpath=//div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-select-option \')][.//span[normalize-space()="QA Engineer"]]', '')
    runner.step('click', 'xpath=//div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-select-option \')][.//span[normalize-space()="QA Engineer"]]', '')
    runner.step('assertText', 'xpath=//label[normalize-space()=\'Job Title\']/ancestor::div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-input-group \')][1]//div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-select-text-input \')]', 'QA Engineer')
    runner.step('type', 'xpath=//label[normalize-space()=\'Vacancy Name\']/ancestor::div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-input-group \')][1]//input', '   ')
    // A diagnostic marker in the optional Description does not replace the literal whitespace Name.
    runner.step('type', 'xpath=' + VacancyChecks.group('Description') + '//textarea', whitespaceMarker)
    runner.journal([kind:'asm10-whitespace-intent', state:'prepared', marker:whitespaceMarker, literalName:'   ', submitted:false])
    runner.vars['managerName'] = new recruitment.VacancyChecks(runner).chooseConfiguredManager()
    runner.step('type', 'xpath=//label[normalize-space()=\'Number of Positions\']/ancestor::div[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-input-group \')][1]//input', '1')
    runner.step('echo', 'SCREENSHOT_CHECKPOINT RECRUIT_VAC_Create_06_02_BEFORE_INVALID_WHITESPACE_SAVE.png', '')
    runner.step('captureEntirePageScreenshot', 'RECRUIT_VAC_Create_06_02_BEFORE_INVALID_WHITESPACE_SAVE.png', '')
    new VacancyChecks(runner).rejectUnnamedVacancy('   ', '.+', whitespaceMarker) {
        runner.step('click', 'xpath=//form[contains(concat(\' \',normalize-space(@class),\' \'),\' oxd-form \')]//button[@type=\'submit\' and normalize-space()=\'Save\']', '')
    }
    runner.finished()
} catch (Throwable t) {
    runner.failed(t)
    throw t
}
