package ai.bunker.mobile;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.NetworkRequest;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Queue;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

/**
 * Finds Bunker nodes in the current local network. It listens for the
 * _bunker._tcp announcement and, because many routers drop such announcements,
 * also asks every address of the phone's own subnet for the node marker.
 */
@CapacitorPlugin(name = "NodeFinder")
public class NodeFinderPlugin extends Plugin {
    private static final String SERVICE_TYPE = "_bunker._tcp.";
    private static final String MARKER_PATH = "/.well-known/bunker";
    private static final int CONNECT_TIMEOUT_MS = 700;
    private static final int READ_TIMEOUT_MS = 1500;
    private static final int SEARCH_SECONDS = 6;
    private static final int MAX_MARKER_BYTES = 1024;

    private ConnectivityManager connectivity;
    private ConnectivityManager.NetworkCallback wifiWatcher;

    /**
     * A node's own access point has no Internet, so Android would send the
     * app's traffic over mobile data. The app talks to nothing but the node.
     */
    @Override
    public void load() {
        connectivity = (ConnectivityManager) getContext().getSystemService(Context.CONNECTIVITY_SERVICE);
        wifiWatcher = new ConnectivityManager.NetworkCallback() {
            private Network bound;

            @Override
            public void onAvailable(Network network) {
                bound = network;
                connectivity.bindProcessToNetwork(network);
            }

            @Override
            public void onLost(Network network) {
                if (network.equals(bound)) {
                    bound = null;
                    connectivity.bindProcessToNetwork(null);
                }
            }
        };
        connectivity.registerNetworkCallback(
            new NetworkRequest.Builder().addTransportType(NetworkCapabilities.TRANSPORT_WIFI).build(), wifiWatcher);
    }

    @Override
    protected void handleOnDestroy() {
        connectivity.unregisterNetworkCallback(wifiWatcher);
        connectivity.bindProcessToNetwork(null);
    }

    @PluginMethod
    public void search(PluginCall call) {
        int port = call.getInt("port", 0);
        if (port < 1 || port > 65535) {
            call.reject("port is required");
            return;
        }
        new Thread(() -> {
            Map<String, String> answers = new ConcurrentHashMap<>();
            ExecutorService pool = Executors.newFixedThreadPool(64);
            Announcements announcements = new Announcements(pool, answers);
            try {
                announcements.start();
                for (String host : neighbours()) {
                    pool.execute(() -> ask(host, port, answers));
                }
                // Announced nodes may add work while the subnet is being asked.
                TimeUnit.MILLISECONDS.sleep(2500);
                announcements.stop();
                pool.shutdown();
                pool.awaitTermination(SEARCH_SECONDS, TimeUnit.SECONDS);
            } catch (InterruptedException error) {
                Thread.currentThread().interrupt();
            } catch (Exception error) {
                call.reject("Поиск в сети не удался. Введите адрес узла.", error);
                return;
            } finally {
                announcements.stop();
                pool.shutdownNow();
            }
            JSArray list = new JSArray();
            for (Map.Entry<String, String> answer : answers.entrySet()) {
                JSObject item = new JSObject();
                item.put("origin", answer.getKey());
                item.put("marker", answer.getValue());
                list.put(item);
            }
            JSObject result = new JSObject();
            result.put("answers", list);
            call.resolve(result);
        }, "bunker-node-search").start();
    }

    /**
     * Addresses next to the phone's own, at most a /24 per interface. Only
     * Wi-Fi, the phone's own hotspot and cable are searched, never the mobile
     * operator's network or a VPN.
     */
    private static Set<String> neighbours() throws Exception {
        Set<String> hosts = new LinkedHashSet<>();
        for (NetworkInterface candidate : Collections.list(NetworkInterface.getNetworkInterfaces())) {
            if (!candidate.isUp() || !candidate.getName().matches("(wlan|swlan|ap|softap|eth|usb|rndis)\\d*(_.*)?")) {
                continue;
            }
            for (InterfaceAddress assigned : candidate.getInterfaceAddresses()) {
                InetAddress address = assigned.getAddress();
                if (!(address instanceof Inet4Address) || !address.isSiteLocalAddress()) {
                    continue;
                }
                String own = address.getHostAddress();
                String prefix = own.substring(0, own.lastIndexOf('.') + 1);
                for (int last = 1; last < 255; last++) {
                    if (!own.equals(prefix + last)) {
                        hosts.add(prefix + last);
                    }
                }
            }
        }
        return hosts;
    }

    private static void ask(String host, int port, Map<String, String> answers) {
        String origin = "http://" + host + ":" + port;
        HttpURLConnection connection = null;
        try {
            connection = (HttpURLConnection) new URL(origin + MARKER_PATH).openConnection();
            connection.setConnectTimeout(CONNECT_TIMEOUT_MS);
            connection.setReadTimeout(READ_TIMEOUT_MS);
            connection.setInstanceFollowRedirects(false);
            connection.setUseCaches(false);
            if (connection.getResponseCode() != 200) {
                return;
            }
            byte[] body = new byte[MAX_MARKER_BYTES];
            int size = 0;
            try (InputStream stream = connection.getInputStream()) {
                int count;
                while (size < body.length && (count = stream.read(body, size, body.length - size)) > 0) {
                    size += count;
                }
            }
            answers.put(origin, new String(body, 0, size, StandardCharsets.UTF_8));
        } catch (Exception ignored) {
            // Nobody there, or some other device.
        } finally {
            if (connection != null) {
                connection.disconnect();
            }
        }
    }

    /** Collects _bunker._tcp announcements; Android resolves one at a time. */
    private final class Announcements implements NsdManager.DiscoveryListener {
        private final NsdManager manager = (NsdManager) getContext().getSystemService(Context.NSD_SERVICE);
        private final ExecutorService pool;
        private final Map<String, String> answers;
        private final Queue<NsdServiceInfo> waiting = new ArrayDeque<>();
        private boolean resolving;
        private boolean started;

        Announcements(ExecutorService pool, Map<String, String> answers) {
            this.pool = pool;
            this.answers = answers;
        }

        synchronized void start() {
            if (manager != null) {
                started = true;
                manager.discoverServices(SERVICE_TYPE, NsdManager.PROTOCOL_DNS_SD, this);
            }
        }

        synchronized void stop() {
            if (started) {
                started = false;
                waiting.clear();
                try {
                    manager.stopServiceDiscovery(this);
                } catch (IllegalArgumentException ignored) {
                    // The discovery never started.
                }
            }
        }

        private synchronized void resolveNext() {
            NsdServiceInfo next = started && !resolving ? waiting.poll() : null;
            if (next == null) {
                return;
            }
            resolving = true;
            manager.resolveService(next, new NsdManager.ResolveListener() {
                @Override
                public void onServiceResolved(NsdServiceInfo service) {
                    InetAddress address = service.getHost();
                    int port = service.getPort();
                    synchronized (Announcements.this) {
                        if (started && address instanceof Inet4Address && address.isSiteLocalAddress()) {
                            pool.execute(() -> ask(address.getHostAddress(), port, answers));
                        }
                    }
                    done();
                }

                @Override
                public void onResolveFailed(NsdServiceInfo service, int errorCode) {
                    done();
                }

                private void done() {
                    synchronized (Announcements.this) {
                        resolving = false;
                    }
                    resolveNext();
                }
            });
        }

        @Override
        public void onServiceFound(NsdServiceInfo service) {
            synchronized (this) {
                waiting.add(service);
            }
            resolveNext();
        }

        @Override
        public synchronized void onStartDiscoveryFailed(String type, int errorCode) {
            started = false;
        }

        @Override
        public void onStopDiscoveryFailed(String type, int errorCode) {}

        @Override
        public void onDiscoveryStarted(String type) {}

        @Override
        public void onDiscoveryStopped(String type) {}

        @Override
        public void onServiceLost(NsdServiceInfo service) {}
    }
}
