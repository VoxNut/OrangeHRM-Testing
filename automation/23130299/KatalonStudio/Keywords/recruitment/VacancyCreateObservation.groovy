package recruitment

import com.google.gson.Gson
import com.google.gson.JsonParseException
import org.openqa.selenium.JavascriptExecutor
import org.openqa.selenium.TimeoutException
import org.openqa.selenium.WebDriver
import org.openqa.selenium.logging.Logs
import org.openqa.selenium.support.ui.WebDriverWait
import java.time.Duration

/** Owns the destructive performance-log reads for one negative Save window. */
class VacancyCreateObservation {
    static final String ROUTE = '/web/index.php/api/v2/recruitment/vacancies'
    private static final String ENDPOINT = RecorderBridge.BASE_URL + ROUTE
    private static final String ADD_FORM = RecorderBridge.BASE_URL + '/web/index.php/recruitment/addJobVacancy'
    private static final String REQUEST = 'Network.requestWillBeSent'
    private static final String EXTRA = 'Network.requestWillBeSentExtraInfo'
    private static final String RESPONSE = 'Network.responseReceived'
    private static final String FINISHED = 'Network.loadingFinished'
    private static final String FAILED = 'Network.loadingFailed'
    private static final String CACHE = 'Network.requestServedFromCache'
    private static final Set<String> EVENTS = [REQUEST, EXTRA, RESPONSE, FINISHED, FAILED, CACHE] as Set

    private final WebDriver driver
    private final Closure controlRead
    private final ExecutionContext context = ExecutionContext.peek()
    private final Gson gson = new Gson()
    private final Map<List, Map> requests = [:]
    private final Map<String, Integer> eventTypes = [:]
    private final Set<String> gaps = [] as Set
    private final String handle
    private final String startUrl
    private Number documentOrigin
    private Logs logs
    private Map before
    private Map after
    private int pollCount
    private int entryCount

    VacancyCreateObservation(WebDriver driver, Closure controlRead) {
        this.driver = driver
        this.controlRead = controlRead
        handle = driver.windowHandle
        startUrl = driver.currentUrl
    }

    void begin() {
        diagnostic('NETWORK_OBSERVER_STARTED')
        try {
            logs = driver.manage().logs()
            Set<String> types = logs.getAvailableLogTypes()
            diagnostic('NETWORK_LOG_TYPES', [types:types.sort()])
            if (!types.contains('performance')) throw blocked('PERFORMANCE_LOG_UNAVAILABLE')
            documentOrigin = currentDocument()
            if (documentOrigin == null) throw blocked('ORIGINAL_TOP_LEVEL_FORM_UNAVAILABLE')
            // Discard only the old backlog, before dispatching any control GET.
            drain(false)
            before = readControl('BEFORE_SAVE')
            drain(true)
            if (!uniqueComplete(before.probeId)) gaps.add('CONTROL_CORRELATION_CHANGED')
            if (requests.values().any { it.method == 'POST' }) gaps.add('VACANCY_POST_BEFORE_SAVE')
            checkOrphanResponses()
            if (!sameForm()) gaps.add('FORM_CHANGED_BEFORE_SAVE')
            if (gaps) throw blocked('PRE_SAVE_COVERAGE_INCOMPLETE')
            diagnostic('NETWORK_COVERAGE_CONFIRMED', [phase:'BEFORE_SAVE', probeId:before.probeId])
        } catch (Exception failure) {
            ObservationFailure terminal = failure instanceof ObservationFailure ?
                failure : blocked('OBSERVER_COMMAND_FAILED', failure)
            diagnostic('NETWORK_COVERAGE_INCOMPLETE', [phase:'BEFORE_SAVE', failureType:failure.class.simpleName,
                reason:terminal.reason, reasons:gaps.toList()])
            throw terminal
        }
    }

    Map finish() {
        try {
            if (sameForm()) after = readControl('AFTER_SAVE')
            else gaps.add('FORM_CHANGED_AFTER_SAVE')
        } catch (Exception failure) {
            gaps.add(failure instanceof ObservationFailure ? failure.reason : 'POST_SAVE_OBSERVER_COMMAND_FAILED')
        }
        try {
            // Even after probe/form failure, retain any POST already queued. The empty tail also
            // prevents a completed control GET from cutting off a later ChromeDriver batch.
            drain(true)
            if (!sameForm()) gaps.add('FORM_CHANGED_AFTER_SAVE')
        } catch (Exception failure) {
            gaps.add(failure instanceof ObservationFailure ? failure.reason : 'FINAL_LOG_READ_FAILED')
        }
        if (!after) gaps.add('POST_SAVE_CONTROL_MISSING')
        else {
            if (before.target != after.target || disagree(before.frame, after.frame) ||
                disagree(before.loader, after.loader)) gaps.add('PRE_POST_CONTEXT_MISMATCH')
            if (before.finishedAt > after.startedAt) gaps.add('PRE_POST_CDP_TIME_ORDER')
            // Detect late duplicate/conflicting events for either probe before final classification.
            if (!uniqueComplete(before.probeId) || !uniqueComplete(after.probeId)) gaps.add('CONTROL_CORRELATION_CHANGED')
        }
        checkOrphanResponses()
        boolean covered = gaps.empty
        Map result = outcome(requests.values(), covered)
        diagnostic(covered ? 'NETWORK_COVERAGE_CONFIRMED' : 'NETWORK_COVERAGE_INCOMPLETE',
            [phase:'AFTER_SAVE', probeId:after?.probeId, beforeProbeId:before.probeId, reasons:gaps.toList(),
             state:result.state, createRequests:result.createRequests])
        return result + [coverageReasons:gaps.toList()]
    }

    private boolean uniqueComplete(String probeId) {
        List<Map> matches = probeMatches(probeId)
        matches.size() == 1 && !matches[0].rejections
    }

    private void checkOrphanResponses() {
        requests.values().findAll { it.vacancyResponse && !it.vacancyRequest }.each { row ->
            if (!(row.responseAt instanceof Number) || row.responseAt >= before.startedAt)
                gaps.add('VACANCY_RESPONSE_WITHOUT_REQUEST')
        }
    }

    private Number currentDocument() {
        if (startUrl != ADD_FORM || driver.windowHandle != handle || driver.currentUrl != startUrl) return null
        return (Number)((JavascriptExecutor)driver).executeScript(
            'return window.top === window && location.href === arguments[0] ? performance.timeOrigin : null;', startUrl)
    }

    private boolean sameForm() {
        documentOrigin != null && currentDocument() == documentOrigin
    }

    private void drain(boolean retain) {
        try {
            waitForLogs().until { readBatch(retain) == 0 }
        } catch (TimeoutException timeout) {
            throw blocked(retain ? 'FINAL_LOG_DRAIN_TIMEOUT' : 'INITIAL_LOG_DRAIN_TIMEOUT', timeout)
        }
    }

    private WebDriverWait waitForLogs() {
        new WebDriverWait(driver, Duration.ofSeconds(4)).pollingEvery(Duration.ofMillis(500))
    }

    private Map readControl(String phase) {
        String probeId = UUID.randomUUID().toString()
        long started = System.nanoTime()
        int initialPolls = pollCount
        int initialEntries = entryCount
        diagnostic('READ_PROBE_STARTED', [phase:phase, probeId:probeId, method:'GET'])
        Exception transportFailure = null
        String transportState = 'HTTP_200_SCHEMA_VALID'
        try {
            Map result = controlRead.call(probeId) as Map
            if (result?.status != 200) throw new IllegalStateException('Control transport requires validated HTTP 200')
        } catch (Exception failure) {
            transportFailure = failure
            transportState = failure instanceof PimEmployeeFixtures.Fault ? failure.state : failure.class.simpleName
        }
        long transportMs = elapsedMs(started)
        List<Map> observed = []
        boolean timedOut = false
        Exception logFailure = null
        try {
            if (transportFailure) drain(true)
            else waitForLogs().until {
                readBatch(true)
                observed = probeMatches(probeId)
                observed.size() == 1 && !observed[0].rejections
            }
        } catch (TimeoutException timeout) {
            timedOut = true
        } catch (Exception failure) {
            logFailure = failure
            gaps.add('PROBE_LOG_READ_FAILED')
        }
        observed = probeMatches(probeId)
        boolean sessionExpired = transportState in ['SESSION_EXPIRED', 'VACANCY_PROBE_LOGIN_DOCUMENT'] ||
            observed.any { it.status == 401 || it.authRedirect }
        String dispatch = observed.any { it.requestObserved } ? 'CDP_REQUEST_OBSERVED' :
            !transportFailure ? 'FETCH_COMPLETED_CDP_REQUEST_UNMATCHED' :
            transportState == 'SESSION_EXPIRED' ? 'FETCH_HTTP_401' :
            transportState == 'CANDIDATE_READ_PERMISSION_DENIED' ? 'FETCH_HTTP_403' :
            transportState == 'VACANCY_OPTIONS_SCHEMA_INVALID' ? 'FETCH_HTTP_200_SCHEMA_REJECTED' :
            transportState in ['VACANCY_PROBE_LOGIN_DOCUMENT','CANDIDATE_DOCUMENT_CONTEXT_INVALID'] ? 'NOT_DISPATCHED' :
            'DISPATCH_UNCONFIRMED'
        String reason = sessionExpired ? 'SESSION_EXPIRED' : transportFailure ? 'READ_TRANSPORT_FAILED' :
            logFailure ? 'PROBE_LOG_READ_FAILED' : observed.size() > 1 ? 'MULTIPLE_MATCHING_REQUESTS' :
            !observed ? (entryCount == initialEntries ? 'PROBE_NO_PERFORMANCE_ENTRIES' : 'PROBE_MARKER_NOT_OBSERVED') :
            observed[0].rejections ? observed[0].rejections.join(',') : null
        Map detail = [phase:phase, probeId:probeId, method:'GET', dispatch:dispatch, transportState:transportState,
            transportMs:transportMs, elapsedMs:elapsedMs(started), probePolls:pollCount-initialPolls,
            probeEntries:entryCount-initialEntries, timedOut:timedOut, reason:reason,
            logFailureType:logFailure?.class?.simpleName, missingIfUnmatched:observed ? [] : [REQUEST, RESPONSE, FINISHED],
            matches:observed.collect { it.subMap(['requestId','target','method','status','requestObserved','responseObserved',
                'completionObserved','failureObserved','missing','rejections','frame','loader']) },
            unmarkedVacancyGets:requests.values().findAll { it.vacancyRequest && it.method == 'GET' && !it.markers }
                .take(12).collect { [requestId:it.requestId, status:it.status, completed:it.completed == true] }]
        if (reason || timedOut) {
            diagnostic(timedOut ? 'READ_PROBE_TIMEOUT' : 'READ_PROBE_MATCH_REJECTED', detail)
            if (sessionExpired && context) SessionGuard.failedLogin()
            throw blocked(reason ?: 'CONTROL_POLL_TIMEOUT', transportFailure ?: logFailure)
        }
        diagnostic('READ_PROBE_COMPLETED', detail)
        return observed[0] + [probeId:probeId]
    }

    private int readBatch(boolean retain) {
        pollCount++
        def entries = logs.get('performance').all
        entryCount += entries.size()
        if (retain) entries.each { parse(it.message) }
        return entries.size()
    }

    private void parse(String message) {
        Map raw
        try {
            raw = gson.fromJson(message, Map)
        } catch (JsonParseException invalid) {
            gaps.add('MALFORMED_LOG_JSON')
            return
        }
        if (!(raw?.message instanceof Map) || !(raw.message.method instanceof String)) {
            gaps.add('MALFORMED_LOG_ENVELOPE')
            return
        }
        String type = raw.message.method
        Map p = raw.message.params instanceof Map ? raw.message.params : [:]
        if (type == 'Tracing.bufferUsage' &&
            (p.error || (p.percentFull instanceof Number && p.percentFull >= 1))) gaps.add('CHROME_LOG_BUFFER_PRESSURE')
        if (!EVENTS.contains(type)) return
        eventTypes[type] = (eventTypes[type] ?: 0) + 1
        if (!(p.requestId instanceof String) || !p.requestId) {
            gaps.add('NETWORK_REQUEST_ID_MISSING')
            return
        }
        List key = [identity(raw.webview), p.requestId]
        Map row = requests.computeIfAbsent(key) { [target:key[0], requestId:key[1], markers:[] as Set] }
        switch (type) {
            case REQUEST:
                if (!(p.request instanceof Map) || !(p.request.url instanceof String) || !(p.request.method instanceof String)) {
                    gaps.add('MALFORMED_NETWORK_REQUEST')
                    return
                }
                marker(row, p.request.headers)
                Map request = [url:p.request.url, method:p.request.method, frame:identity(p.frameId),
                    loader:identity(p.loaderId), time:p.timestamp]
                if (!row.request) row.request = request
                else if (row.request != request) row.repeated = true
                if (p.redirectResponse) {
                    row.redirect = true
                    if (request.url.startsWith(RecorderBridge.BASE_URL + '/web/index.php/auth/')) row.authRedirect = true
                }
                if (vacancyEndpoint(request.url)) {
                    row.vacancyRequest = true
                    if (!row.method || request.method == 'POST') row.method = request.method
                }
                break
            case EXTRA:
                marker(row, p.headers)
                break
            case RESPONSE:
                if (!(p.response instanceof Map) || !(p.response.url instanceof String)) {
                    gaps.add('MALFORMED_NETWORK_RESPONSE')
                    return
                }
                Map response = [url:p.response.url, status:p.response.status instanceof Number ? p.response.status.intValue() : null,
                    frame:identity(p.frameId), loader:identity(p.loaderId), time:p.timestamp]
                if (!row.response) row.response = response
                else if (row.response != response) row.repeated = true
                if (vacancyEndpoint(response.url)) row.vacancyResponse = true
                if (p.response.fromDiskCache || p.response.fromServiceWorker || p.response.fromPrefetchCache) row.cached = true
                row.status = row.response.status
                row.responseAt = row.response.time
                break
            case FINISHED:
                if (row.completed && row.finishedAt != p.timestamp) row.repeated = true
                row.completed = true
                row.finishedAt = p.timestamp
                break
            case FAILED:
                row.failed = true
                break
            case CACHE:
                row.cached = true
                break
        }
    }

    private static void marker(Map row, Object headers) {
        if (!(headers instanceof Map)) return
        def key = headers.keySet().find { CandidateReadback.VACANCY_PROBE_HEADER.equalsIgnoreCase(it.toString()) }
        def value = key == null ? null : headers[key]
        if (value instanceof String && value ==~ /[0-9a-f-]{36}/) row.markers.add(value)
    }

    private List<Map> probeMatches(String probeId) {
        requests.values().findAll { it.markers.contains(probeId) }.collect { row ->
            Map request = row.request ?: [:]
            Map response = row.response ?: [:]
            List<String> missing = []
            if (!request) missing.add(REQUEST)
            if (!response) missing.add(RESPONSE)
            if (!row.completed) missing.add(FINISHED)
            List<String> rejected = []
            if (missing) rejected.add('MISSING_NETWORK_EVENTS')
            if (!row.target) rejected.add('NETWORK_WEBVIEW_MISSING')
            if (request && (request.method != 'GET' || !vacancyEndpoint(request.url))) rejected.add('WRONG_METHOD_OR_ENDPOINT')
            if (response && (response.status != 200 || (request && response.url != request.url)))
                rejected.add('RESPONSE_STATUS_OR_URL_MISMATCH')
            if (disagree(request.frame, response.frame)) rejected.add('FRAME_MISMATCH')
            if (disagree(request.loader, response.loader)) rejected.add('LOADER_MISMATCH')
            if (row.failed) rejected.add('NETWORK_LOADING_FAILED')
            if (row.cached) rejected.add('CONTROL_RESPONSE_SERVED_FROM_CACHE')
            if (row.repeated || row.redirect || row.markers.size() != 1) rejected.add('AMBIGUOUS_REQUEST_OR_REDIRECT')
            if (!missing && (!([request.time, response.time, row.finishedAt].every { it instanceof Number }) ||
                request.time > response.time || response.time > row.finishedAt)) rejected.add('INVALID_CDP_TIME_ORDER')
            [requestId:row.requestId, target:row.target, frame:request.frame ?: response.frame,
             loader:request.loader ?: response.loader, startedAt:request.time, finishedAt:row.finishedAt,
             method:request.method, status:response.status, authRedirect:row.authRedirect == true,
             requestObserved:!request.isEmpty(), responseObserved:!response.isEmpty(),
             completionObserved:row.completed == true, failureObserved:row.failed == true,
             missing:missing, rejections:rejected]
        }
    }

    private static boolean disagree(String first, String second) {
        first != null && second != null && first != second
    }

    private static String identity(Object value) {
        value instanceof String && value ? value : null
    }

    private static boolean vacancyEndpoint(String address) {
        address == ENDPOINT || address?.startsWith(ENDPOINT + '?')
    }

    private static long elapsedMs(long started) {
        (System.nanoTime() - started).intdiv(1_000_000L)
    }

    private void diagnostic(String event, Map details = [:]) {
        Map row = [event:event, executionId:context?.executionId, caseId:context?.caseId, endpoint:ROUTE,
            pollCount:pollCount, logEntries:entryCount, eventTypes:eventTypes, logGaps:gaps.toList(),
            timestampDomains:[network:'CDP monotonic seconds', elapsed:'JVM monotonic milliseconds']] + details
        String json = gson.toJson(row)
        println('[VACANCY NETWORK] ' + json)
        if (context) {
            try { new File(context.root, 'logs/vacancy-network.jsonl').append(json + '\n', 'UTF-8') }
            catch (IOException error) { println('[VACANCY NETWORK LOG UNAVAILABLE] ' + error.class.simpleName) }
        }
    }

    private ObservationFailure blocked(String reason, Throwable cause = null) {
        gaps.add(reason)
        new ObservationFailure(reason, cause)
    }

    private static class ObservationFailure extends IllegalStateException {
        final String reason
        ObservationFailure(String reason, Throwable cause) {
            super('[BLOCKED_PREREQUISITE / NETWORK_COVERAGE] ' + reason + '; see VACANCY NETWORK diagnostics.', cause)
            this.reason = reason
        }
    }

    static Map outcome(Collection<Map> rows, boolean covered) {
        List<Map> writes = rows.findAll { it.method == 'POST' }
        List<Map> observations = writes.collect { [status:it.status, completed:it.completed == true, failed:it.failed == true] }
        String state
        if (!writes) state = covered ? 'CLIENT_VALIDATION_BLOCKED' : 'NETWORK_COVERAGE_INCOMPLETE'
        else if (writes.size() != 1 || writes[0].repeated || writes[0].redirect || writes[0].failed || !writes[0].completed)
            state = 'CREATE_OUTCOME_UNCERTAIN'
        else if (writes[0].status in 200..299) state = 'CREATE_HTTP_SUCCESS_RECONCILE_ID'
        else if (writes[0].status in 400..499) state = 'CREATE_HTTP_REJECTED_PERSISTENCE_UNVERIFIED'
        else state = 'CREATE_OUTCOME_UNCERTAIN'
        return [state:state, coverage:covered ? 'SAME_FRAME_PRE_POST_CONTROL' : 'INCOMPLETE', createRequests:observations]
    }
}
