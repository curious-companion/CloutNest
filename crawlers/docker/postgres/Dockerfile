FROM postgres:16-alpine

# Set environment variables for PostgreSQL
ENV POSTGRES_DB=cloutnest_creators
ENV POSTGRES_USER=cloutnest
ENV POSTGRES_PASSWORD=cloutnest_password

# Copy init script
COPY init.sql /docker-entrypoint-initdb.d/

#Expose Postgres port
EXPOSE 5432