import * as socketio from 'socket.io-client';

import { Uri } from "vscode";

import { IConnectionEventListener } from "./IConnectionEventListener";
import { IConnectionService } from "./IConnectionService";
import { ILogMessage } from '../../models/ILogMessage';
import { IObjectList } from '../../models/IObjectList';
import { IState } from '../../models/IState';
import { ScriptId } from "../../models/ScriptId";
import { inject, injectable } from "inversify";
import TYPES from "../../Types";
import { IStatusBarService } from "../statusBar/IStatusBarService";
import { HOST_COMMAND_TIMEOUT_MS, readLogLinesAnswer } from "./hostCommandAnswer";
import { SEND_TO_TIMEOUT_MS, readSendToAnswer } from "./sendToAnswer";
import { withAckTimeout } from "./withAckTimeout";

@injectable()
export class ConnectionServiceAdmin4 implements IConnectionService {
    public isConnected: boolean = false;

    constructor(
        @inject(TYPES.services.statusBarService) private statusBarService: IStatusBarService
    ) { }

    private connectionTimeout = 10 * 1000;
    private reconnectionTimeout = 2000;

    private connectionEventListeners: Array<IConnectionEventListener> = new Array();
    private client: SocketIOClient.Socket | undefined = undefined;
    
    registerConnectionEventListener(listener: IConnectionEventListener): void {
        if (this.connectionEventListeners.includes(listener)) {
            return;
        }

        this.connectionEventListeners.push(listener);
    }
    
    async connect(uri: Uri, autoReconnect: boolean, allowSelfSignedCertificate: boolean): Promise<void> {
        const message = this.statusBarService.setStatusBarMessage(`$(sync~spin) Connecting to ioBroker on '${uri}'`);

        if (this.client && this.client.connected) {
            this.client.disconnect();
        }

        return new Promise<void>((resolve, reject) => {
            this.client = socketio(uri.toString());
            this.registerSocketEvents();

            const timeout = setTimeout(() => {
                if (!this.isConnected) {
                    message.dispose();
                    reject(new Error(`Could not connect to '${uri}' after ${this.connectionTimeout / 1000} seconds. Allow self signed certificate ${allowSelfSignedCertificate}`));
                }
            }, this.connectionTimeout);

            this.client.on("connect", () => {
                clearTimeout(timeout);
                this.isConnected = true;
                message.dispose();
                resolve();
            });

            this.client.on("connect_timeout", (err: any) => {
                clearTimeout(timeout);
                message.dispose();
                reject(new Error(`Could not connect to '${uri}'. Reason: ${err}.`));
            });
            
            this.client.on("connect_error", (err: any) => {
                clearTimeout(timeout);
                message.dispose();
                reject(new Error(`Could not connect to '${uri}'. Reason: ${err}.`));
            });

            this.client.on("reconnect_attempt", () => {
                this.client?.disconnect();
                this.client?.removeAllListeners();

                if (autoReconnect) {
                    this.registerSocketEvents();
                    this.startReconnectTimeout();
                }
            });
        });
    }

    async connectWithToken(): Promise<void> {
        throw new Error("Password protected ioBroker installations are not supported for Admin 4. Use Admin 5 or higher.");
    }
    
    disconnect(): Promise<void> {
        return new Promise<void>((resolve) => {
            this.client?.disconnect();

            this.client?.on("disconnect", () => {
                resolve();
            });
        });
    }
    
    registerForLogs(logAction: (logMessage: ILogMessage) => void): Promise<void> {
        return new Promise<void>((resolve, reject) => {
            if (this.client && this.isConnected) {

                this.client.on("log", logAction);
    
                this.client.emit("requireLog", true, (err: any) => {
                    if (err) {
                        reject(new Error(`Could not register for logs: ${err}`));
                    } else {
                        resolve();
                    }                    
                });
            } else {
                reject(new Error("Could not register for logs: Client is not connected"));
            }
        });
    }

    unregisterForLogs(logAction: (logMessage: ILogMessage) => void): Promise<void> {
        return new Promise<void>((resolve, reject) => {
            if (this.client && this.isConnected) {

                this.client.off("log", logAction);    
                this.client.emit("requireLog", false, (err: any) => {
                    if (err) {
                        reject(new Error(`Could not unregister for logs: ${err}`));
                    } else {
                        resolve();
                    }
                });
            }
        });
    }

    registerForObjectChange(pattern: string, onChangeAction: (id: string, value: any) => void): Promise<void> {
        return new Promise<void>((resolve, reject) => {
            if (this.client && this.isConnected) {          
                this.client.on("objectChange", (id: string, value: any) => {
                    // TODO: This will be called for all registered patterns!
                    onChangeAction(id, value);
                });

                this.client.emit("subscribeObjects", pattern, (err: any) => {
                    if (err) {
                        reject(new Error(`Could not subscribe for pattern '${pattern}': ${err}`));
                    } else {
                        resolve();
                    }
                });  
            } else {
                reject(new Error(`Could not subscribe for pattern '${pattern}': Client is not connect`));
            }
        });
    }

    unregisterObjectChange(pattern: string): Promise<void> {
        return new Promise<void>((resolve, reject) => {
            if (this.client && this.isConnected) {
                this.client.emit("unsubscribeObjects", pattern, (err: any) => {
                    if (err) {
                        reject(new Error(`Could not unsubscribe for pattern '${pattern}': ${err}`));
                    } else {
                        resolve();
                    }
                });  
            } else {
                resolve();
            }
        });
    }

    getAllObjects(): Promise<IObjectList> {
        throw new Error("Not implemented");
    }

    getObject<TObject>(objectId: string | ScriptId): Promise<TObject> {
        return withAckTimeout(new Promise<TObject>((resolve, reject) => {
            if (this.client && this.isConnected) {
                this.client.emit("getObject", objectId, (err: any, script: TObject) => {
                    if (err) {
                        reject(new Error(`Could not get object with args '${objectId}': ${err}`));
                    } else {
                        resolve(script);
                    }
                });
            } else {
                reject(new Error(`Could not get object with id '${objectId}': Client is not connect`));
            }
        }), `getObject '${objectId}'`);
    }

    setObject(objectId: string | ScriptId, obj: any): Promise<void> {
        return withAckTimeout(new Promise<void>((resolve, reject) => {
            if (this.client && this.isConnected) {
                this.client.emit("setObject", objectId, obj, (err: any) => {
                    if (err) {
                        reject(new Error(`Could not upload script with id '${objectId}': ${err}`));
                    } else {
                        resolve();
                    }
                });
            } else {
                reject(new Error(`Cannot get object with id '${objectId}': Client is not connect`));
            }
        }), `setObject '${objectId}'`);
    }

    deleteObject(objectId: string | ScriptId): Promise<void> {
        return withAckTimeout(new Promise<void>((resolve, reject) => {
            if (this.client && this.isConnected) {
                this.client.emit("delObject", objectId, (err: any) => {
                    if (err) {
                        reject(new Error(`Could not delete object '${objectId}': ${err}`));
                    } else {
                        resolve();
                    }
                });
            } else {
                reject(new Error(`Could not delete object '${objectId}': Client is not connected`));
            }
        }), `delObject '${objectId}'`);
    }

    extendObject(objectId: string | ScriptId, obj: any): Promise<void> {
        return withAckTimeout(new Promise<void>((resolve, reject) => {
            if (this.client && this.isConnected) {
                this.client.emit("extendObject", objectId, obj, (err: any) => {
                    if (err) {
                        reject(new Error(`Could not extend object '${objectId}' with '${JSON.stringify(obj)}'`));
                    } else {
                        resolve();
                    }
                });
            } else {
                reject(new Error(`Could not extend object '${objectId}': Client is not connected`));
            }
        }), `extendObject '${objectId}'`);
    }

    getSystemObjectView<TResult>(type: string, startKey: string, endKey: string): Promise<TResult[]> {
        return withAckTimeout(new Promise<TResult[]>((resolve, reject) => {
            if (this.client && this.isConnected) {
                this.client.emit("getObjectView", "system", type,{"startkey": startKey,"endkey": `${endKey}\u9999`}, (err: any, doc: { rows: {id: string, value: TResult}[] }) => {
                    if (err) {
                        reject(new Error(`Error while retreiving object view: Type: ${type} | startKey: ${startKey} | endKey: ${endKey}`));
                    }
                    resolve(doc.rows.map(row => row.value));
                });
            } else {
                reject(new Error(`Error while retreiving object view: Type: ${type} | startKey: ${startKey} | endKey: ${endKey}`));
            }
        }), `getObjectView '${type}'`);
    }

    getState(): Promise<IState> {
        throw new Error("Not implemented");
    }

    setState(id: string, state: Pick<IState, "val" | "ack">): Promise<void> {
        return withAckTimeout(new Promise<void>((resolve, reject) => {
            if (this.client && this.isConnected) {
                this.client.emit("setState", id, state, (err: any) => {
                    if (err) {
                        reject(new Error(`Could not set state with id '${id}': ${err}`));
                    } else {
                        resolve();
                    }
                });
            } else {
                reject(new Error(`Could not set state with id '${id}': Client is not connect`));
            }
        }), `setState '${id}'`);
    }

    getLogs(hostId: string, lines: number): Promise<string[]> {
        return new Promise<string[]>((resolve, reject) => {
            const client = this.client;
            if (!client || !this.isConnected) {
                reject(new Error("Could not get logs: Client is not connected."));
                return;
            }

            let settled = false;
            // A host in a multihost setup can be unreachable, and then the command is never answered.
            const timeout = setTimeout(() => {
                if (settled) {
                    return;
                }

                settled = true;
                reject(new Error(`Could not get logs from host '${hostId}': The host did not answer within ${HOST_COMMAND_TIMEOUT_MS / 1000} seconds.`));
            }, HOST_COMMAND_TIMEOUT_MS);

            const onAnswer = (response: unknown) => {
                if (settled) {
                    return;
                }

                settled = true;
                clearTimeout(timeout);

                const answer = readLogLinesAnswer(response);
                if ("error" in answer) {
                    reject(new Error(`Could not get logs from host '${hostId}': ${answer.error}`));
                } else {
                    resolve(answer.lines);
                }
            };

            try {
                client.emit("sendToHost", hostId.replace(/^system\.host\./, ""), "getLogs", lines, onAnswer);
            } catch (error) {
                settled = true;
                clearTimeout(timeout);
                reject(error instanceof Error ? error : new Error(`Could not get logs from host '${hostId}': ${error}`));
            }
        });
    }

    sendTo<TAnswer>(instance: string, command: string, message: unknown): Promise<TAnswer> {
        return new Promise<TAnswer>((resolve, reject) => {
            const client = this.client;
            if (!client || !this.isConnected) {
                reject(new Error("Could not send command: Client is not connected."));
                return;
            }

            let settled = false;
            const timeout = setTimeout(() => {
                if (settled) {
                    return;
                }

                settled = true;
                reject(new Error(`The adapter '${instance}' did not answer '${command}' within ${SEND_TO_TIMEOUT_MS / 1000} seconds.`));
            }, SEND_TO_TIMEOUT_MS);

            const onAnswer = (response: unknown) => {
                if (settled) {
                    return;
                }

                settled = true;
                clearTimeout(timeout);

                const answer = readSendToAnswer<TAnswer>(response);
                if ("error" in answer) {
                    reject(new Error(answer.error));
                } else {
                    resolve(answer.result);
                }
            };

            try {
                client.emit("sendTo", instance, command, message, onAnswer);
            } catch (error) {
                settled = true;
                clearTimeout(timeout);
                reject(error instanceof Error ? error : new Error(`Could not send '${command}' to '${instance}': ${String(error)}`));
            }
        });
    }

    private registerSocketEvents(): void {
        if (this.client) {
            this.client.on("connect", () => {
                this.isConnected = true;
                this.connectionEventListeners.forEach(listener => listener.onConnected());
            });
            
            this.client.on("disconnect", () => {
                this.isConnected = false;
                this.connectionEventListeners.forEach(listener => listener.onDisconnected());
            });
        }
    }

    private startReconnectTimeout() {
        setTimeout(async () => {
            try {
                await this.client?.connect();
            } catch (_: any) {
                this.startReconnectTimeout();
            }            
        }, this.reconnectionTimeout);
    }
}