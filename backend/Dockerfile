# syntax=docker/dockerfile:1
FROM maven:3.9.13-eclipse-temurin-21-noble AS build
WORKDIR /build
COPY pom.xml ./
COPY src ./src
# The default Maven profile runs unit tests without requiring a database.
RUN --mount=type=cache,target=/root/.m2 mvn -B --no-transfer-progress clean verify

FROM eclipse-temurin:21-jre-noble AS runtime
WORKDIR /app
ENV SPRING_PROFILES_ACTIVE=prod \
    SERVER_ADDRESS=0.0.0.0 \
    PORT=8080 \
    SERVER_TOMCAT_THREADS_MAX=40 \
    SERVER_TOMCAT_THREADS_MIN_SPARE=5 \
    JAVA_TOOL_OPTIONS="-XX:InitialRAMPercentage=10.0 -XX:MaxRAMPercentage=50.0 -XX:ReservedCodeCacheSize=48m -Xss512k -XX:+ExitOnOutOfMemoryError"
COPY --from=build --chown=10001:10001 /build/target/cinenext-api-0.1.0-SNAPSHOT.jar /app/app.jar
USER 10001:10001
EXPOSE 8080
CMD ["java", "-jar", "/app/app.jar"]
