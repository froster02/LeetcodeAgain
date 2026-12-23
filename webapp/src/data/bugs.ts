export interface BugSnippet { id: string; lang: "java" | "cpp"; name: string; goal: string; code: string; line: number; fix: string; why: string }

// `line` is the broken line, counted from 1. tests/bugs.test.js compiles each
// one and checks that the broken code fails and the fix passes.
export const BUGS: BugSnippet[] = [
  { id: "j-bs", lang: "java", name: "Binary search", goal: "Return the index of target in a sorted array, or -1.", line: 3, fix: "    while (lo <= hi) {",
    why: "With lo < hi the loop stops while one element is still unchecked.",
    code: `static int search(int[] a, int target) {
    int lo = 0, hi = a.length - 1;
    while (lo < hi) {
        int mid = lo + (hi - lo) / 2;
        if (a[mid] == target) return mid;
        if (a[mid] < target) lo = mid + 1;
        else hi = mid - 1;
    }
    return -1;
}` },
  { id: "j-kadane", lang: "java", name: "Maximum subarray", goal: "Return the largest sum of a non-empty contiguous part.", line: 2, fix: "    int best = a[0], run = 0;",
    why: "Starting best at 0 gives 0 when every number is negative.",
    code: `static int maxSubArray(int[] a) {
    int best = 0, run = 0;
    for (int x : a) {
        run = Math.max(x, run + x);
        best = Math.max(best, run);
    }
    return best;
}` },
  { id: "j-longest", lang: "java", name: "Longest unique substring", goal: "Return the length of the longest substring with no repeated character.", line: 6, fix: "        if (last.containsKey(c)) left = Math.max(left, last.get(c) + 1);",
    why: "An old position to the left of the window would pull left backwards.",
    code: `static int longest(String s) {
    Map<Character, Integer> last = new HashMap<>();
    int left = 0, best = 0;
    for (int i = 0; i < s.length(); i++) {
        char c = s.charAt(i);
        if (last.containsKey(c)) left = last.get(c) + 1;
        last.put(c, i);
        best = Math.max(best, i - left + 1);
    }
    return best;
}` },
  { id: "j-equals", lang: "java", name: "Count equal pairs", goal: "Count the positions where two lists hold the same value.", line: 4, fix: "        if (a.get(i).equals(b.get(i))) same++;",
    why: "== compares Integer objects. It only seems to work for small cached values, -128 to 127.",
    code: `static int same(List<Integer> a, List<Integer> b) {
    int same = 0;
    for (int i = 0; i < a.size(); i++)
        if (a.get(i) == b.get(i)) same++;
    return same;
}` },
  { id: "j-comparator", lang: "java", name: "Sort by value", goal: "Sort numbers from smallest to largest, for any int.", line: 3, fix: "    Arrays.sort(copy, (x, y) -> Integer.compare(x, y));",
    why: "x - y overflows when the values are far apart, so the order flips.",
    code: `static Integer[] sorted(Integer[] a) {
    Integer[] copy = a.clone();
    Arrays.sort(copy, (x, y) -> x - y);
    return copy;
}` },
  { id: "j-subsets", lang: "java", name: "All subsets", goal: "Collect every subset of the array.", line: 2, fix: "    out.add(new ArrayList<>(path));",
    why: "The same list is added each time, and backtracking later empties it. Store a copy.",
    code: `static void subsets(int[] a, int i, List<Integer> path, List<List<Integer>> out) {
    out.add(path);
    for (int j = i; j < a.length; j++) {
        path.add(a[j]);
        subsets(a, j + 1, path, out);
        path.remove(path.size() - 1);
    }
}` },
  { id: "j-prefix", lang: "java", name: "Subarrays with sum k", goal: "Count the contiguous parts that add up to k.", line: 3, fix: "    seen.put(0, 1);",
    why: "Without the empty prefix, parts that start at index 0 are never counted.",
    code: `static int count(int[] a, int k) {
    Map<Integer, Integer> seen = new HashMap<>();
    seen.put(0, 0);
    int sum = 0, total = 0;
    for (int x : a) {
        sum += x;
        total += seen.getOrDefault(sum - k, 0);
        seen.merge(sum, 1, Integer::sum);
    }
    return total;
}` },
  { id: "j-knapsack", lang: "java", name: "0/1 knapsack", goal: "Get the most value within capacity c, using each item at most once.", line: 4, fix: "        for (int w = c; w >= weight[i]; w--)",
    why: "Going up reuses values already updated for this item, so it can be taken twice.",
    code: `static int knapsack(int[] weight, int[] value, int c) {
    int[] best = new int[c + 1];
    for (int i = 0; i < weight.length; i++)
        for (int w = weight[i]; w <= c; w++)
            best[w] = Math.max(best[w], best[w - weight[i]] + value[i]);
    return best[c];
}` },
  { id: "j-islands", lang: "java", name: "Flood fill", goal: "Return the size of the island that contains cell (r, c). Land is 1.", line: 3, fix: "    g[r][c] = 0;",
    why: "The cell is never marked as visited, so neighbors keep calling each other.",
    code: `static int area(int[][] g, int r, int c) {
    if (r < 0 || c < 0 || r >= g.length || c >= g[0].length || g[r][c] == 0) return 0;
    g[r][c] = 1;
    return 1 + area(g, r + 1, c) + area(g, r - 1, c) + area(g, r, c + 1) + area(g, r, c - 1);
}` },
  { id: "j-topk", lang: "java", name: "Kth largest", goal: "Return the kth largest number.", line: 2, fix: "    PriorityQueue<Integer> heap = new PriorityQueue<>();",
    why: "A max-heap throws away the largest numbers. Keep k in a min-heap, so the smallest leaves first.",
    code: `static int kthLargest(int[] a, int k) {
    PriorityQueue<Integer> heap = new PriorityQueue<>(Collections.reverseOrder());
    for (int x : a) {
        heap.offer(x);
        if (heap.size() > k) heap.poll();
    }
    return heap.peek();
}` },
  { id: "j-merge", lang: "java", name: "Merge intervals", goal: "Merge overlapping intervals.", line: 6, fix: "            out.get(out.size() - 1)[1] = Math.max(out.get(out.size() - 1)[1], x[1]);",
    why: "A later interval can end inside the current one, so taking its end would shrink the result.",
    code: `static List<int[]> merge(int[][] a) {
    Arrays.sort(a, (x, y) -> Integer.compare(x[0], y[0]));
    List<int[]> out = new ArrayList<>();
    for (int[] x : a) {
        if (!out.isEmpty() && x[0] <= out.get(out.size() - 1)[1])
            out.get(out.size() - 1)[1] = x[1];
        else out.add(new int[]{x[0], x[1]});
    }
    return out;
}` },
  { id: "j-coins", lang: "java", name: "Coin change", goal: "Return the fewest coins that make the amount, or -1.", line: 3, fix: "    Arrays.fill(dp, amount + 1);",
    why: "Adding 1 to Integer.MAX_VALUE wraps to a negative number, which then looks like the minimum.",
    code: `static int coins(int[] coins, int amount) {
    int[] dp = new int[amount + 1];
    Arrays.fill(dp, Integer.MAX_VALUE);
    dp[0] = 0;
    for (int a = 1; a <= amount; a++)
        for (int c : coins)
            if (c <= a) dp[a] = Math.min(dp[a], dp[a - c] + 1);
    return dp[amount] > amount ? -1 : dp[amount];
}` },
  { id: "c-bs", lang: "cpp", name: "First position", goal: "Return the first index whose value is at least target.", line: 6, fix: "        else hi = mid;",
    why: "mid itself may be the answer, so it has to stay in the range.",
    code: `int lowerBound(const vector<int>& a, int target) {
    int lo = 0, hi = a.size();
    while (lo < hi) {
        int mid = lo + (hi - lo) / 2;
        if (a[mid] < target) lo = mid + 1;
        else hi = mid - 1;
    }
    return lo;
}` },
  { id: "c-size", lang: "cpp", name: "Is it sorted?", goal: "Return true when the values never go down. An empty list is sorted.", line: 2, fix: "    for (size_t i = 0; i + 1 < a.size(); i++)",
    why: "size() is unsigned, so 0 - 1 becomes a huge number and the loop reads past the end.",
    code: `bool isSorted(const vector<int>& a) {
    for (size_t i = 0; i < a.size() - 1; i++)
        if (a.at(i) > a.at(i + 1)) return false;
    return true;
}` },
  { id: "c-reverse", lang: "cpp", name: "Reverse a list", goal: "Reverse a singly linked list and return the new head.", line: 8, fix: "    return prev;",
    why: "When the loop ends, head is null. prev is the last node, which is the new head.",
    code: `Node* reverseList(Node* head) {
    Node* prev = nullptr;
    while (head) {
        Node* next = head->next;
        head->next = prev;
        prev = head; head = next;
    }
    return head;
}` },
  { id: "c-window", lang: "cpp", name: "Shortest window", goal: "Return the length of the shortest part with a sum of at least target, or 0. Values are positive.", line: 5, fix: "        while (sum >= target) {",
    why: "One new value can allow several shrinks, so keep going while the window is still valid.",
    code: `int shortest(const vector<int>& a, int target) {
    int left = 0, sum = 0, best = INT_MAX;
    for (int i = 0; i < (int)a.size(); i++) {
        sum += a[i];
        if (sum >= target) {
            best = min(best, i - left + 1);
            sum -= a[left++];
        }
    }
    return best == INT_MAX ? 0 : best;
}` },
  { id: "c-bst", lang: "cpp", name: "Validate a BST", goal: "Return true when the tree is a valid binary search tree. The first call uses LONG_MIN and LONG_MAX.", line: 4, fix: "    return valid(t->left, lo, t->val) && valid(t->right, t->val, hi);",
    why: "The outer limits are lost, so a deep node can break an ancestor’s rule.",
    code: `bool valid(Tree* t, long lo, long hi) {
    if (!t) return true;
    if (t->val <= lo || t->val >= hi) return false;
    return valid(t->left, LONG_MIN, t->val) && valid(t->right, t->val, LONG_MAX);
}` },
  { id: "c-overflow", lang: "cpp", name: "Integer square root", goal: "Return the whole part of the square root of x.", line: 5, fix: "        if ((long long)mid * mid <= x) lo = mid;",
    why: "mid * mid overflows int for large x. Widen one side before multiplying.",
    code: `int root(int x) {
    int lo = 0, hi = x;
    while (lo < hi) {
        int mid = lo + (hi - lo + 1LL) / 2;
        if ((int)((unsigned)mid * mid) <= x) lo = mid;
        else hi = mid - 1;
    }
    return lo;
}` },
  { id: "c-byvalue", lang: "cpp", name: "Memoized Fibonacci", goal: "Return the nth Fibonacci number and leave the results in memo.", line: 1, fix: "long long fib(int n, vector<long long>& memo) {",
    why: "memo is passed by value, so every call fills its own copy and the caller’s stays empty.",
    code: `long long fib(int n, vector<long long> memo) {
    if (n < 2) return n;
    if (memo[n]) return memo[n];
    return memo[n] = fib(n - 1, memo) + fib(n - 2, memo);
}` },
  { id: "c-heap", lang: "cpp", name: "Dijkstra", goal: "Return the shortest distance from node 0 to each node. Edges are {to, weight}.", line: 9, fix: "            if (d + w < dist[to]) {",
    why: "It compares only the last edge, not the whole distance through this node.",
    code: `vector<int> dijkstra(const vector<vector<pair<int,int>>>& g) {
    vector<int> dist(g.size(), INT_MAX);
    priority_queue<pair<int,int>, vector<pair<int,int>>, greater<>> pq;
    dist[0] = 0; pq.push({0, 0});
    while (!pq.empty()) {
        auto [d, u] = pq.top(); pq.pop();
        if (d > dist[u]) continue;
        for (auto [to, w] : g[u]) {
            if (w < dist[to]) {
                dist[to] = d + w;
                pq.push({dist[to], to});
            }
        }
    }
    return dist;
}` },
  { id: "c-topo", lang: "cpp", name: "Can finish courses", goal: "Return true when all courses can be finished. Each pair is {course, needs}.", line: 11, fix: "        for (int v : next[u]) if (--need[v] == 0) q.push(v);",
    why: "A course is ready only when its last requirement is done, not after the first one.",
    code: `bool canFinish(int n, const vector<pair<int,int>>& pairs) {
    vector<vector<int>> next(n);
    vector<int> need(n);
    for (auto [c, p] : pairs) { next[p].push_back(c); need[c]++; }
    queue<int> q;
    for (int i = 0; i < n; i++) if (!need[i]) q.push(i);
    int done = 0;
    while (!q.empty()) {
        int u = q.front(); q.pop();
        done++;
        for (int v : next[u]) if (--need[v] >= 0) q.push(v);
    }
    return done == n;
}` },
  { id: "c-brackets", lang: "cpp", name: "Valid brackets", goal: "Return true when round and square brackets close in the right order.", line: 9, fix: "    return st.empty();",
    why: "Brackets that were opened but never closed are still on the stack.",
    code: `bool balanced(const string& s) {
    stack<char> st;
    for (char c : s) {
        if (c == '(' || c == '[') { st.push(c); continue; }
        char open = c == ')' ? '(' : '[';
        if (st.empty() || st.top() != open) return false;
        st.pop();
    }
    return true;
}` },
  { id: "c-lcs", lang: "cpp", name: "Longest common subsequence", goal: "Return the length of the longest common subsequence.", line: 5, fix: "            dp[i][j] = a[i-1] == b[j-1] ? dp[i-1][j-1] + 1 : max(dp[i-1][j], dp[i][j-1]);",
    why: "Restarting at 0 on a mismatch finds the longest common substring instead.",
    code: `int lcs(const string& a, const string& b) {
    vector<vector<int>> dp(a.size() + 1, vector<int>(b.size() + 1));
    for (size_t i = 1; i <= a.size(); i++)
        for (size_t j = 1; j <= b.size(); j++)
            dp[i][j] = a[i-1] == b[j-1] ? dp[i-1][j-1] + 1 : 0;
    return dp[a.size()][b.size()];
}` },
  { id: "c-find", lang: "cpp", name: "Union-find", goal: "Join the groups of a and b. Return false when they were already joined.", line: 7, fix: "    parent[ra] = rb;",
    why: "It moves only a, not its root, so the rest of a’s group is left behind.",
    code: `int findRoot(vector<int>& parent, int x) {
    return parent[x] == x ? x : findRoot(parent, parent[x]);
}
bool join(vector<int>& parent, int a, int b) {
    int ra = findRoot(parent, a), rb = findRoot(parent, b);
    if (ra == rb) return false;
    parent[a] = rb;
    return true;
}` },
];
