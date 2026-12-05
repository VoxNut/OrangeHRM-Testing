package recruitment

import org.openqa.selenium.*
import java.time.LocalDate

/** State-specific workflow setup and history assertions. No candidate is borrowed from the demo. */
class WorkflowChecks extends CandidateChecks {
    static final String INITIAL = 'Application Initiated'
    static final String SHORT = 'Shortlisted'
    static final String REJECTED = 'Rejected'
    static final String SCHEDULED = 'Interview Scheduled'
    final Map<String,Map> workflowAttempts = [:]

    WorkflowChecks(String caseId) { super(caseId) }

    Map fixture(String state = INITIAL, String suffix = 'A', Map interview = null) {
        Map record = (Map) EvidenceCapture.fixture { prepareWorkflowFixture(state, suffix, interview) }
        capture('BEFORE_ACTION_WORKFLOW') // business starting state after setup has released screenshot quota
        return record
    }
    protected Map prepareWorkflowFixture(String state, String suffix, Map interview) {
        Map vac = vacancy()
        Map d = create(draft(vac, suffix, [first:'Flow', last:'Nguyen' + token + suffix]))
        d.fixtureVacancy = vac
        stage(INITIAL); historySequence([INITIAL])
        if (state in [SHORT, SCHEDULED]) transition(d, 'Shortlist', SHORT, 'Shortlist ' + token)
        if (state == REJECTED) transition(d, 'Reject', REJECTED, 'Reject initial ' + token)
        if (state == SCHEDULED) {
            assert interview : 'Schedule fixture requires interview data prepared before creating records'
            schedule(d, interview)
            d.interview = interview
        }
        // State-specific setup is complete. Re-enter the main module through Dashboard/Recruitment
        // before opening the exact owned profile required by the existing workflow assertions.
        list()
        reopen(d); stage(state)
        return d
    }
    String status() {
        String text = one("//p[starts-with(normalize-space(),'Status:')]").text.trim()
        return text.replaceFirst(/^Status:\s*/, '').trim()
    }
    void stage(String expected) {
        waitFor().until { status() == expected }
        assert status() == expected : 'Wrong workflow state'
    }
    List<Map<String,String>> history() {
        heading('Candidate History')
        List<Map<String,String>> rows = allRows('Description')
        assert rows && rows.every { it.Description?.trim() && it['Performed Date']?.trim() } : 'History event/date missing'
        return rows
    }
    List<String> historyEvents() { return history().collect { it.Description } }
    static String historyEvent(String description) {
        String text = (description ?: '').toLowerCase().replaceAll(/\s+/, ' ').trim()
        if (text =~ /\bshortlist(?:ed)?\b/) return SHORT
        if (text =~ /\breject(?:ed)?\b/) return REJECTED
        if ((text =~ /\binterview\b/) && (text =~ /\bschedul(?:e|ed)\b/)) return SCHEDULED
        if (text =~ /\b(added|assigned|applied|initiated)\b/) return INITIAL
        return null // Unknown translations/events require review; never classify by current status.
    }
    static List<String> historyChain(List<String> descriptions) {
        List<String> classified = descriptions.collect { historyEvent(it) }
        assert classified && classified.every { it != null } : 'Unrecognized History description; inspect actual translated event'
        // Add Candidate (16) and Assign Vacancy (1) can be separate initial events in source.
        List<String> chain = []
        classified.each { value -> if (!(value == INITIAL && chain && chain[-1] == INITIAL)) chain << value }
        return chain
    }
    static boolean historyAppended(List<String> before, List<String> after, String target) {
        List<String> added = new ArrayList<String>(after)
        for (String previous : before) { if (!added.remove(previous)) return false }
        return added.size() == 1 && historyEvent(added[0]) == target
    }
    void historySequence(List<String> expected) {
        List<String> actual = historyChain(historyEvents())
        assert actual == expected || actual.reverse() == expected : 'Wrong History event chain: expected=' + expected + '; actual=' + actual
    }
    void noTransition(Map d, String oldState, List<String> before) {
        reopen(d); stage(oldState)
        assert historyEvents() == before : 'Cancelled/invalid action persisted a history event'
    }
    void actionForm(Map d, String action) {
        requireOwned(d); reopen(d)
        String actionButton = "//div[${cls('orangehrm-recruitment-actions')}]" + button(action).substring(1)
        ready()
        List<WebElement> allowed = visible(actionButton)
        assert allowed.size() == 1 && allowed[0].enabled : 'Server-rendered allowed action missing/disabled: ' + action
        String beforeStatus=status()
        assert (action=='Shortlist' && beforeStatus==INITIAL) || (action=='Reject' && beforeStatus in [INITIAL,SHORT]) ||
            (action=='Schedule Interview' && beforeStatus==SHORT) : 'Candidate status is not eligible for '+action
        allowed[0].click() // Native UI; source doWorkflow navigates to a dedicated action page.
        try {
            waitFor().until {
                Map state=pageState()
                if(state.login) SessionGuard.lost('Workflow action form redirected to login')
                if(state.networkError) throw new PimEmployeeFixtures.Fault('WORKFLOW_ACTION_DOCUMENT_UNAVAILABLE',
                    'Action navigation returned a browser/server error document; no Save sent and no action replay')
                if(!state.authenticated || !state.domComplete || state.loading || state.challenge) return false
                if(actionCandidateId(driver().currentUrl)!=candidateId(d.url.toString())) return false
                if(actionSelection(driver().currentUrl)!=[Shortlist:'2',Reject:'3','Schedule Interview':'4'][action])
                    throw new IllegalStateException('Action route selectedAction differs from native button')
                return actionMarkersReady(action,beforeStatus,d)
            }
        } catch(Throwable failure) {
            if (WorkflowRouteRecovery.repairable(caseId)) {
                WorkflowRouteRecovery.noteFlow(this,d,action,beforeStatus)
            } else WorkflowRouteRecovery.note(executionContext,candidateId(d.url.toString()),driver().currentUrl)
            navigationLog('ACTION_FORM_STOPPED',[action:action,candidateId:candidateId(d.url.toString()),
                beforeStatus:beforeStatus,url:safeUrl(driver().currentUrl),errorType:failure.class.simpleName,
                noSaveSent:true,noActionReplay:true])
            if (WorkflowRouteRecovery.repairable(caseId) && failure instanceof TimeoutException && action=='Schedule Interview') {
                workflowRecovery().restoreAction(this,d,action,beforeStatus) {
                    actionMarkersReady(action,beforeStatus,d)
                }
                verifyRestoredAction(d)
                return
            }
            throw failure
        }
        assert actionCandidateId(driver().currentUrl) == candidateId(d.url.toString()) : 'Action page Candidate ID differs'
        assert candidateNameMatches(value(field('Candidate')), fullName(d)) : 'Action Candidate name differs'
        equalsValue(field('Vacancy'), d.vacancy.toString())
    }
    protected WorkflowRouteRecovery workflowRecovery() { new WorkflowRouteRecovery() }
    protected void verifyRestoredAction(Map d) {
        assert actionCandidateId(driver().currentUrl) == candidateId(d.url.toString()) : 'Action page Candidate ID differs'
        assert candidateNameMatches(value(field('Candidate')), fullName(d)) : 'Action Candidate name differs'
        equalsValue(field('Vacancy'), d.vacancy.toString())
    }
    protected boolean actionMarkersReady(String action,String beforeStatus,Map d) {
        // CandidateActionLayout + action-specific controls, not heading/URL alone.
        String title=action=='Schedule Interview' ? action : action+' Candidate'
        String key=[Shortlist:'recruitment.shortlist_candidate',Reject:'recruitment.reject_candidate',
            'Schedule Interview':'recruitment.schedule_interview'][action]
        if(!shown("//h6[normalize-space()=${lit(title)} or normalize-space()=${lit(key)}]")) return false
        if(!shown(field('Candidate')) || !shown(field('Vacancy')) || !shown(field('Current Status'))) return false
        if(!candidateNameMatches(value(field('Candidate')),fullName(d)) || value(field('Vacancy'))!=d.vacancy ||
            value(field('Current Status'))!=beforeStatus) return false
        if(!interactive(button('Save')) || !interactive(button('Cancel'))) return false
        if(action=='Schedule Interview') return interactive(field('Interview Title')) && interactive(interviewerInput(0)) &&
            interactive(field('Date')) && interactive(field('Time')) && shown(area('Notes'))
        return shown(area('Notes'))
    }
    static String actionSelection(String url) {
        if(!actionCandidateId(url)) return null
        List<String> actions=(new URI(url).rawQuery ?: '').split('&').findAll {it.startsWith('selectedAction=')}.collect {it.substring(15)}
        actions.size()==1 && actions[0] in ['2','3','4'] ? actions[0] : null
    }
    static String actionCandidateId(String url) {
        try {
            URI uri = new URI(url)
            if (uri.scheme != 'https' || uri.host != new URI(BASE).host || uri.port != -1 || uri.userInfo ||
                uri.path != '/web/index.php/recruitment/changeCandidateVacancyStatus') return null
            List<String> ids = (uri.rawQuery ?: '').split('&').findAll { it.startsWith('candidateId=') }.collect { it.substring(12) }
            return ids.size() == 1 && ids[0] ==~ /[1-9]\d*/ ? ids[0] : null
        } catch (Exception ignored) { return null }
    }
    protected boolean workflowRecordProof(Map d, String target) {
        Map state = pageState()
        if (state.login) throw new IllegalStateException('[AUTH_SESSION_LOST_AFTER_SUBMIT] Workflow outcome uncertain; never replay action')
        if (!sameRoute(driver().currentUrl, d.url.toString()) || !state.authenticated || !state.domComplete || state.loading || state.challenge || state.networkError) return false
        if (!shown(field('Email'))) return false
        return value(field('Email')) == d.email && candidateNameMatches(value(FIRST) + ' ' + value(MIDDLE) + ' ' + value(LAST), fullName(d)) && status() == target
    }
    protected void saveWorkflowAction(Map d, String operation, String target, Closure postcondition) {
        requireOwned(d)
        assert postcondition != null : 'Workflow verification requires operation-specific assertions'
        String key = d.url.toString() + ':' + operation
        assert !workflowAttempts.containsKey(key) : 'Workflow action already attempted; reconcile the owned record, never resubmit'
        Map auth = pageState()
        if (auth.login || !auth.authenticated) throw new IllegalStateException('[ENVIRONMENT / AUTHENTICATION BLOCKED] Workflow form lost authentication before Save; no submit sent. Complete manual login and rerun independently.')
        Map attempt = [kind:'workflow-action', operation:operation, candidateId:candidateId(d.url.toString()),
            url:d.url, ownership:token, state:'prepared', submitted:false]
        workflowAttempts[key] = attempt
        track(new LinkedHashMap(attempt))
        Map context = [phase:'WORKFLOW_' + operation.toUpperCase().replace(' ', '_')]
        context.beforeSubmit = { attempt.state = 'submitted'; track(new LinkedHashMap(attempt)) }
        context.afterSubmit = { attempt.submitted = true; track(new LinkedHashMap(attempt)) }
        try {
            saveSuccess('Successfully Updated', context) { diagnostic -> workflowRecordProof(d, target) }
            attempt.state = 'observed'; track(new LinkedHashMap(attempt))
            attempt.state = 'identified'; track(new LinkedHashMap(attempt))
            reopen(d); verifyDetails(d); stage(target) // Fresh GET, same Candidate ID and immutable fields.
            postcondition.call() // History/interview assertions must complete before marking this action verified.
            attempt.state = 'verified'; track(new LinkedHashMap(attempt))
        } catch (Throwable failure) {
            attempt.state = context.saveAttempted == true ? 'uncertain' : 'prepared'
            track(new LinkedHashMap(attempt))
            if (attempt.state == 'uncertain') {
                SessionGuard.recordUncertainMutation(caseId, operation)
                if (WorkflowRouteRecovery.repairable(caseId)) WorkflowRouteRecovery.noteUncertain(this,d,operation)
            }
            throw failure
        }
    }
    void transition(Map d, String action, String target, String note) {
        requireOwned(d)
        reopen(d)
        String previous = status()
        assert (action == 'Shortlist' && previous == INITIAL) || (action == 'Reject' && previous in [INITIAL, SHORT])
        List<String> before = historyEvents()
        actionForm(d, action)
        boolean hasNotes = shown(area('Notes'))
        if (caseId == 'RECRUIT_FLOW_History_03' && !hasNotes)
            blocked('Reject Notes are required for this case. Confirm the native Notes control before Reject Save.')
        if (hasNotes) replace(area('Notes'), note)
        capture('BEFORE_' + action.toUpperCase())
        saveWorkflowAction(d, action, target) {
            List<String> after = historyEvents()
            assert historyAppended(before, after, target) : 'Previous history lost or new target event absent'
            List<String> chain = previous == SHORT ? [INITIAL, SHORT, target] : [INITIAL, target]
            historySequence(chain)
            EvidenceCapture.capture('AFTER_WORKFLOW_REOPEN', false, [candidateId:d.candidateId, status:target, history:chain])
        }
        if (hasNotes) d[action.toLowerCase() + 'Note'] = note
        track([kind:'candidate-state', url:d.url, email:d.email, from:previous, to:target, notes:hasNotes ? note : '(optional field not present)'])
    }
    void cancelTransition(Map d, String action, String expectedState, String note) {
        reopen(d); stage(expectedState)
        List<String> before = historyEvents()
        actionForm(d, action)
        if (shown(area('Notes'))) replace(area('Notes'), note)
        buttonClick('Cancel')
        waitFor().until { driver().currentUrl == d.url }
        noTransition(d, expectedState, before)
        EvidenceCapture.capture('AFTER_CANCEL_REOPEN', false, [candidateId:d.candidateId, status:expectedState, historyUnchanged:true])
    }
    Map interviewData(String suffix, Map overrides = [:]) {
        String interviewer = config('interviewerA', '').toString().trim()
        if (!overrides.containsKey('interviewers') && !interviewer) blocked('Set interviewerA to an exact, active employee suggestion before scheduling.')
        if (config('timeFormat', '').toString() == '24h') blocked('Configured 24h display contradicts supplied OxdTimeInput (hh:mm a); inspect deployment before proceeding.')
        // A fixed survey value remains fixed. Generic valid-date controls use the browser's civil day.
        Map<String,String> fixedDates = ['06':'2026-11-10', '07':'2026-11-10', '08':'2026-11-10', '12':'2026-11-12']
        ensureCandidatesStarted()
        Map clock = (Map)((org.openqa.selenium.JavascriptExecutor)driver()).executeScript(
            "const d=new Date();return {day:[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'),zone:Intl.DateTimeFormat().resolvedOptions().timeZone};")
        String resolved = fixedDates[suffix] ?: LocalDate.parse(clock.day.toString()).plusDays(14).toString()
        Map data = [title:'Interview ' + token + suffix, interviewers:[interviewer], date:resolved,
            time:suffix == '12' ? '14:00' : '10:30', notes:suffix == '12' ? 'Đánh giá kỹ năng QA' : 'First round']
        data.putAll(overrides)
        track([kind:'interview-input', designDate:fixedDates[suffix], resolvedDate:data.date, resolved:data,
            browserDay:clock.day, browserTimezone:clock.zone, localTimezone:java.time.ZoneId.systemDefault().id,
            dateRule:overrides.containsKey('date') ? 'CASE_OVERRIDE' : fixedDates[suffix] ? 'FIXED_DESIGN_DATE' : 'GENERIC_VALID_DATE_BROWSER_DAY_PLUS_14'])
        return data
    }
    void scheduleForm(Map d) {
        requireOwned(d); reopen(d); stage(SHORT)
        actionForm(d, 'Schedule Interview')
        equalsValue(field('Current Status'), SHORT)
    }
    String timeText(String time24) {
        assert time24 ==~ /(?:[01]\d|2[0-3]):[0-5]\d/ : 'Invalid internal 24h interview time'
        int hour = Integer.parseInt(time24.substring(0, 2))
        return String.format('%02d', hour % 12 == 0 ? 12 : hour % 12) + time24.substring(2) + (hour < 12 ? ' AM' : ' PM')
    }
    void setTime(String time24, boolean invalid = false) {
        String display = invalid ? time24 : timeText(time24)
        replace(field('Time'), display, !invalid)
        if (!invalid) equalsValue(field('Time'), display)
    }
    static String interviewerInput(int index) {
        assert index >= 0 && index < 5
        return "(//div[${cls('orangehrm-recruitment-interviewer-input')}])[${index + 1}]//div[${cls('oxd-autocomplete-wrapper')}]//input"
    }
    static String interviewerOptions(int index) {
        return interviewerInput(index) + "/ancestor::div[${cls('oxd-autocomplete-wrapper')}][1]" +
            "//*[@role='listbox' and ${cls('oxd-autocomplete-dropdown')}]//*[@role='option' and ${cls('oxd-autocomplete-option')}]"
    }
    static boolean interviewerOptionMatches(String optionText, String expected) {
        if (autocompletePlaceholder(optionText)) return false
        String normOpt = VacancyChecks.normalizeManagerName(optionText)
        if (VacancyTable.isExcludedManagerCandidate(normOpt)) return false
        String normExp = VacancyChecks.normalizeManagerName(expected)
        if (candidateNameMatches(normOpt, normExp)) return true
        List<String> parts = normOpt.tokenize(' ')
        String firstLast = parts.size() > 1 ? parts.first() + ' ' + parts.last() : normOpt
        return candidateNameMatches(firstLast, normExp)
    }
    String selectInterviewer(int index, String expected) {
        return (String) measure('INTERVIEWER_AUTOCOMPLETE') { selectInterviewerIdentity(index,expected) }
    }
    protected String selectInterviewerIdentity(int index, String expected) {
        assert expected?.trim() && expected.length() < 100 : 'EmployeeAutocomplete requires a nonblank name shorter than 100 characters'
        long deadline = System.nanoTime() + java.time.Duration.ofSeconds(seconds).toNanos()
        WebElement input = selectionWait(deadline).until {
            List<WebElement> fields = visible(interviewerInput(index))
            assert fields.size() <= 1 : 'Ambiguous indexed interviewer field'
            return fields && fields[0].enabled ? fields[0] : null
        }
        input.sendKeys(Keys.chord(Keys.CONTROL, 'a'), Keys.BACK_SPACE)
        String query = interviewerQuery(expected)
        boolean clicked = false
        String selectedLabel = expected
        List<String> queries = [query]
        List<String> parts = VacancyChecks.normalizeManagerName(expected).tokenize(' ')
        if (parts.size()>2) queries << parts.first()+' '+parts.last()
        queries = queries.unique()
        boolean found = false
        for (String search : queries) {
            query = search
            WebElement freshInput = one(interviewerInput(index))
            freshInput.sendKeys(Keys.chord(Keys.CONTROL, 'a'), Keys.BACK_SPACE)
            freshInput.sendKeys(query)
            String result = selectionWait(deadline).until {
                List<WebElement> options = visible(interviewerOptions(index))
                if (options.size()==1 && options[0].text.trim().equalsIgnoreCase('No records found')) return 'NOT_FOUND'
                List<WebElement> matches = options.findAll { interviewerOptionMatches(it.text, expected) }
                assert matches.size() <= 1 : 'Ambiguous employee identity; configure a uniquely identifiable interviewer'
                if (!matches || !matches[0].enabled) return null
                selectedLabel = VacancyChecks.normalizeManagerName(matches[0].text)
                return 'READY'
            }
            if (result == 'READY') { found = true; break }
        }
        if (!found) throw new EmployeeIdentity.NotFound('[INTERVIEWER NOT_FOUND] No exact active suggestion on Schedule Interview; no Save')
        String settingKey = index == 0 ? 'interviewerA' : 'interviewerB'
        Map cached = executionContext.interviewerDiscovery[settingKey] as Map
        String previousId = cached?.employeeId && candidateNameMatches(cached.displayName?.toString(), selectedLabel) ? cached.employeeId.toString() : null
        Map identity = EmployeeIdentity.resolve(driver(), '/api/v2/recruitment/interviewers', query, selectedLabel, previousId)
        if (index > 0) assert identity.id.toString() != executionContext.interviewerDiscovery.interviewerA?.employeeId?.toString() :
            'Interviewer B must be a different employee ID from A'
        List<WebElement> exact = visible(interviewerOptions(index)).findAll { candidateNameMatches(it.text, selectedLabel) }
        assert exact.size() == 1 : 'Interviewer suggestion changed while verifying employee identity'
        centeredNativeClick(exact[0]); clicked = true
        selectionWait(deadline).until {
            List<WebElement> fields = visible(interviewerInput(index))
            String actualVal = fields.size() == 1 ? fields[0].getDomProperty('value') : ''
            if (clicked && fields.size() == 1 && (candidateNameMatches(actualVal, selectedLabel) || candidateNameMatches(actualVal, expected)) &&
                visible(interviewerOptions(index)).empty &&
                visible(interviewerInput(index) + "/ancestor::div[${cls('oxd-input-group')}][1]//*[${cls('oxd-input-field-error-message')}]").empty) {
                selectedLabel = VacancyChecks.normalizeManagerName(actualVal ?: selectedLabel)
                return true
            }
            return false
        }
        Map verifiedRecord = [
            state: 'VERIFIED',
            displayName: selectedLabel,
            selected: selectedLabel,
            employeeId: identity.id.toString(),
            searchQuery: query,
            verificationMethod: 'Schedule Interview InterviewerAutocomplete (/api/v2/recruitment/interviewers)',
            verifiedTimestamp: java.time.OffsetDateTime.now().toString(),
            executionId: executionContext.executionId
        ]
        executionContext.interviewerDiscovery[settingKey] = verifiedRecord
        executionContext.interviewerDiscovery.status = 'VERIFIED'
        executionContext.persist()
        return selectedLabel
    }
    String interviewerQuery(String expected) {
        String full = VacancyChecks.normalizeManagerName(expected)
        List<Map> records = [executionContext.interviewerDiscovery.interviewerA, executionContext.interviewerDiscovery.interviewerB].findAll { it } as List<Map>
        Map cached = records.find { it.state == 'VERIFIED' && candidateNameMatches(it.displayName?.toString(), full) && it.searchQuery }
        if (cached) return cached.searchQuery.toString()
        List<Map> managers = (executionContext.managerDiscovery?.verifiedPool ?: []) as List<Map>
        Map manager = managers.find { it.state == 'VERIFIED' && candidateNameMatches(it.displayName?.toString(), full) }
        return manager?.searchQuery?.toString() ?: manager?.tableDisplayName?.toString() ?: full
    }
    void fillInterview(Map data) {
        replace(field('Interview Title'), data.title.toString())
        List<String> names = new ArrayList<String>((data.interviewers as List<String>) ?: [])
        assert names.size() <= 5 && names.collect { it.trim().replaceAll(/\s+/, ' ') }.unique(false).size() == names.size() : 'One to five distinct employee identities only'
        Set<String> chosenNormalized = new LinkedHashSet<>()
        List<String> employeeIds = []
        names.eachWithIndex { String name, int index ->
            if (index > 0) buttonClick('Add Another')
            assert visible("//div[${cls('orangehrm-recruitment-interviewer-input')}]").size() == index + 1 : 'Add another did not create exactly one interviewer field'
            String settingKey = index == 0 ? 'interviewerA' : 'interviewerB'
            boolean isManual = (executionContext.settings?.get(settingKey) ?: '').toString().trim() != ''
            List<String> pool = [name]
            if (!isManual) {
                List<Map> discovered = (executionContext.interviewerDiscovery?.candidates ?: executionContext.managerDiscovery?.candidates ?: []) as List<Map>
                discovered.each { Map c ->
                    String cn = VacancyChecks.normalizeManagerName(c.candidateName?.toString())
                    if (cn && !pool.any { VacancyChecks.normalizeManagerName(it) == cn }) pool << cn
                }
            }
            String verified = null
            Throwable lastErr = null
            for (String candidate in pool) {
                String normCand = VacancyChecks.normalizeManagerName(candidate)
                if (chosenNormalized.contains(normCand)) continue
                try {
                    verified = selectInterviewer(index, candidate)
                    if (!chosenNormalized.contains(VacancyChecks.normalizeManagerName(verified))) {
                        chosenNormalized << VacancyChecks.normalizeManagerName(verified)
                        String employeeId = executionContext.interviewerDiscovery[settingKey]?.employeeId?.toString()
                        assert employeeId ==~ /[1-9]\d*/ && !employeeIds.contains(employeeId) :
                            'Native selections must resolve to distinct active numeric employee IDs'
                        employeeIds << employeeId
                        names[index] = verified
                        break
                    }
                    verified = null
                } catch (EmployeeIdentity.NotFound err) {
                    lastErr = err
                    if (isManual) throw err
                }
            }
            if (!verified) throw (lastErr ?: new IllegalStateException('[BLOCKED / NO_VERIFIED_INTERVIEWER] Could not verify active interviewer on Schedule Interview'))
        }
        data.interviewers = names
        data.interviewerIds = employeeIds
        if (data.date) enterDate('Date', data.date.toString())
        else replace(field('Date'), '')
        setTime(data.time.toString())
        if (data.notes) replace(area('Notes'), data.notes.toString())
    }
    void schedule(Map d, Map data) {
        reopen(d); stage(SHORT)
        List<String> before = historyEvents()
        scheduleForm(d); fillInterview(data)
        capture('BEFORE_SCHEDULE_SAVE')
        saveWorkflowAction(d, 'Schedule Interview', SCHEDULED) {
            assert historyAppended(before, historyEvents(), SCHEDULED) : 'Expected exactly one new Schedule Interview event'
            historySequence([INITIAL, SHORT, SCHEDULED])
            verifyInterview(d, data)
        }
        track([kind:'candidate-state', url:d.url, email:d.email, from:SHORT, to:SCHEDULED, interview:data])
    }
    boolean openEvent(Map d, String description, boolean optional = false) {
        reopen(d)
        history()
        WebElement t = table('Description')
        List<String> headers = t.findElements(By.xpath(".//div[@role='columnheader']")).collect { it.text.trim() }
        int index = headers.indexOf('Description') + 1
        String descriptionPath = index > 0 ? "./div[@role='cell'][${index}]" :
            ".//div[${cls('oxd-table-card-cell')}][./div[${cls('header')} and normalize-space()='Description']]/div[${cls('data')}]"
        List<WebElement> rows = t.findElements(By.xpath(ROWS)).findAll {
            historyEvent(it.findElement(By.xpath(descriptionPath)).text.trim()) == description
        }
        assert rows.size() == 1 : 'Event is not unique on own Candidate History: ' + description
        List<WebElement> view = rows[0].findElements(By.xpath(".//button[.//i[${cls('bi-pencil-fill')}]]")).findAll { it.displayed && it.enabled }
        assert view.size() <= 1 : 'Ambiguous History detail control'
        if (!view && optional) return false
        if (!view) blocked('History Edit/details unavailable for ' + description + '; source gates pencil by event.editable. No event assertion is omitted.')
        view[0].click(); heading('View Action History')
        assert historyCandidateId(driver().currentUrl) == candidateId(d.url.toString()) : 'History details opened a different Candidate'
        assert candidateNameMatches(value(field('Candidate')), fullName(d))
        equalsValue(field('Vacancy'), d.vacancy.toString())
        Map labels = [(SHORT):'Shortlist', (REJECTED):'Reject', (SCHEDULED):'Schedule Interview']
        equalsValue(field('Performed Action'), labels[description].toString())
        assert value(field('Performed By')).trim() && value(field('Performed Date')).trim() : 'History actor/date absent'
        return true
    }
    static String historyCandidateId(String url) {
        try {
            URI uri = new URI(url)
            if (uri.scheme != 'https' || uri.host != new URI(BASE).host || uri.port != -1 || uri.userInfo) return null
            def match = uri.path =~ /^\/web\/index\.php\/recruitment\/candidateHistory\/([1-9]\d*)\/([1-9]\d*)$/
            return match.matches() ? match.group(1) : null
        } catch (Exception ignored) { return null }
    }
    void verifyInterview(Map d, Map data) {
        openEvent(d, SCHEDULED)
        equalsValue(field('Interview Title'), data.title.toString())
        String date = dateText(data.date.toString(), one(field('Date')).getAttribute('placeholder'))
        equalsValue(field('Date'), date)
        equalsValue(field('Time'), timeText(data.time.toString()))
        if (data.notes) equalsValue(area('Notes'), data.notes.toString())
        List<String> people = visible("//div[${cls('orangehrm-recruitment-interviewer-input')}]//div[${cls('oxd-autocomplete-wrapper')}]//input").collect { it.getDomProperty('value') }
        List<String> expectedPeople = data.interviewers as List<String>
        assert people.size() == expectedPeople.size() && people.every { person -> expectedPeople.count { candidateNameMatches(person, it) } == 1 } &&
            people.collect { it.trim().replaceAll(/\s+/, ' ') }.unique().size() == people.size() :
            'Persisted interviewer identities differ: ' + people
        String historyId = new URI(driver().currentUrl).path.tokenize('/')[-1]
        Map proof = candidateReadback().scheduledInterview(d, historyId)
        assert proof.interviewerIds.size() == data.interviewerIds.size() &&
            proof.interviewerIds.toSet() == data.interviewerIds.toSet() : 'Persisted interview is linked to different employee IDs'
        EvidenceCapture.capture('INTERVIEW_DETAILS_VERIFIED', false, proof + [candidateId:d.candidateId,
            resolvedDate:data.date, time:data.time, notes:data.notes, title:data.title])
        track([kind:'interview-readback', candidateId:d.candidateId] + proof)
        reopen(d); verifyDetails(d); stage(SCHEDULED)
    }
    void inspectOptionalHistoryDetails(Map d, String event) {
        if (openEvent(d, event, true)) {
            EvidenceCapture.capture('HISTORY_DETAILS_VERIFIED', false, [candidateId:d.candidateId, action:event])
            reopen(d)
        }
    }
    void verifyEventNote(Map d, String event, String expected) {
        openEvent(d, event)
        equalsValue(area('Notes'), expected)
        EvidenceCapture.capture('HISTORY_NOTE_VERIFIED', false, [candidateId:d.candidateId, note:expected, action:event])
        reopen(d)
    }
    void scheduleNegative(Map d, Map data, String problem) {
        reopen(d); stage(SHORT)
        List<String> before = historyEvents()
        scheduleForm(d)
        fillInterview(data)
        String path
        String regex
        switch (problem) {
            case 'title': path = field('Interview Title'); regex = 'Required'; equalsValue(path, ''); break
            case 'interviewer': path = interviewerInput(0); regex = 'Required'; equalsValue(path, ''); break
            case 'date': path = field('Date'); regex = 'Required'; equalsValue(path, ''); break
            case 'invalidDate':
                path = field('Date'); regex = '(?i).*(valid date|invalid date|invalid format|yyyy|dd.mm).*'
                String invalid = '31/02/2027'
                track([kind:'invalid-interview-date', attempted:invalid, placeholder:one(path).getAttribute('placeholder')])
                replace(path, invalid, false)
                if (value(path) != invalid) {
                    assert value(path) == '' : 'Invalid date was coerced into another nonempty value: ' + value(path)
                    EvidenceCapture.capture('VALIDATION_DATE_INPUT_BLOCKED', false, [attempted:invalid, actual:'']); buttonClick('Cancel'); noTransition(d, SHORT, before); return
                }
                break
            case 'invalidTime':
                path = field('Time'); regex = '(?i).*(valid time|invalid time|invalid format|hh.mm).*'
                setTime('25:99', true)
                if (value(path) != '25:99') {
                    assert value(path) == '' : 'Invalid time was coerced into another nonempty value: ' + value(path)
                    EvidenceCapture.capture('VALIDATION_TIME_INPUT_BLOCKED', false, [attempted:'25:99', actual:'']); buttonClick('Cancel'); noTransition(d, SHORT, before); return
                }
                break
            case 'unknownInterviewer':
                path = interviewerInput(0); regex = '(?i)(Required|.*invalid.*|.*valid.*)'
                String missing = 'DELETED_INTERVIEWER_' + token
                one(path).sendKeys(missing)
                waitFor().until {
                    List<WebElement> options = visible(interviewerOptions(0))
                    return options.size() == 1 && options[0].text.trim().equalsIgnoreCase('No records found')
                }
                one(path).sendKeys(Keys.TAB) // Deliberately do not select an employee.
                break
            default: throw new IllegalArgumentException('Unknown negative schedule target: ' + problem)
        }
        String key = d.url.toString() + ':invalid-' + problem
        assert !workflowAttempts.containsKey(key) : 'Invalid schedule already attempted; never replay'
        Map attempt = [kind:'workflow-validation', operation:problem, ownership:token, url:d.url, state:'submitted']
        workflowAttempts[key] = attempt; track(new LinkedHashMap(attempt))
        try {
            buttonClick('Save'); error(path, regex)
            assert shown(field('Interview Title')) && actionCandidateId(driver().currentUrl) == candidateId(d.url.toString()) : 'Invalid schedule unexpectedly navigated away'
            noTransition(d, SHORT, before)
            attempt.state = 'verified'; attempt.rejected = true; track(new LinkedHashMap(attempt))
        } catch (Throwable failure) {
            SessionGuard.recordUncertainMutation(caseId, 'Invalid Schedule Interview Save or readback')
            attempt.state = 'uncertain'; track(new LinkedHashMap(attempt))
            if (WorkflowRouteRecovery.repairable(caseId)) WorkflowRouteRecovery.noteUncertain(this,d,'Schedule Interview')
            throw failure
        }
    }
    void inspectActionMenus() {
        String xp = "//button[@aria-haspopup='menu'] | //button[.//i[${cls('bi-three-dots-vertical')} or ${cls('bi-three-dots')}]]"
        List<WebElement> menus = visible(xp)
        if (menus.size() > 1) blocked('Multiple action menus; scope the live Application Stage menu before validating forbidden actions.')
        if (menus) menus[0].click()
    }
    void forbiddenAction(String text) {
        assert owned.containsKey(driver().currentUrl) : 'Allowed-action assertion requires this case\'s exact owned Profile'
        ready()
        String action = "//div[${cls('orangehrm-recruitment-actions')}]//button[normalize-space()=${lit(text)}]"
        assert visible(action).empty : 'Forbidden action is visible in this state: ' + text
    }
}
